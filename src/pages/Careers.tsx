import { FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import IcoBadge from "@/components/IcoBadge";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import { usePageMeta } from "@/lib/usePageMeta";
import { isEmail, isUkPhone } from "@/lib/submitForm";
import { ANY_POSITION, CAREERS_BIZ, CV_MAX_MB, DAYS, EMPLOYMENT, type Vacancy } from "@/lib/careersOptions";
import { site, emailHref } from "@/config/site";

type Mode = "application" | "interest";

type Form = {
  vacancyId: string;
  position: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  employment: string;
  days: string[];
  times: string;
  experience: string;
  rightToWork: string;
  additional: string;
  consent: boolean;
};

const empty: Form = {
  vacancyId: "",
  position: "",
  name: "",
  email: "",
  phone: "",
  location: CAREERS_BIZ.londis,
  employment: "",
  days: [],
  times: "",
  experience: "",
  rightToWork: "",
  additional: "",
  consent: false,
};

type Errors = Partial<Record<keyof Form | "cv", string>>;

const DAY_NAMES: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

export default function Careers() {
  usePageMeta(
    "Careers",
    "Join the team at Londis Bath Lane, Leicester. Apply for current vacancies or register your interest for future shifts.",
  );

  const [vacancies, setVacancies] = useState<Vacancy[] | null>(null);
  const [mode, setMode] = useState<Mode>("application");
  const [form, setForm] = useState<Form>(empty);
  const [cv, setCv] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [token, setToken] = useState("");
  const [done, setDone] = useState<{ ref: string; mode: Mode; emailed: boolean } | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const vacRef = useRef<HTMLDivElement>(null);
  const turnstile = useRef<TurnstileHandle>(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}api/careers/vacancies`)
      .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : { vacancies: [] }))
      .then((d: { vacancies: Vacancy[] }) => {
        setVacancies(d.vacancies || []);
        if (!d.vacancies?.some((v) => v.status === "hiring")) setMode("interest");
      })
      .catch(() => {
        setVacancies([]);
        setMode("interest");
      });
  }, []);

  const hiring = vacancies?.filter((v) => v.status === "hiring") ?? [];
  const interestRoles = vacancies?.filter((v) => v.status === "interest") ?? [];
  const hasVacancies = hiring.length > 0;

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const toggleDay = (d: string) =>
    setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] }));

  const scrollTo = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: "smooth", block: "start" });

  const startApplication = (v?: Vacancy) => {
    setMode("application");
    setDone(null);
    if (v) setForm((f) => ({ ...f, vacancyId: String(v.id) }));
    setTimeout(() => scrollTo(formRef.current), 0);
  };

  const startInterest = (role?: string) => {
    setMode("interest");
    setDone(null);
    if (role) setForm((f) => ({ ...f, position: role }));
    setTimeout(() => scrollTo(formRef.current), 0);
  };

  const onCv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    e.target.value = "";
    if (!f) return;
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (!["pdf", "doc", "docx"].includes(ext))
      return setErrors((x) => ({ ...x, cv: "Please upload a PDF or Word document." }));
    if (f.size > CV_MAX_MB * 1024 * 1024)
      return setErrors((x) => ({ ...x, cv: `Your CV must be ${CV_MAX_MB} MB or smaller.` }));
    setErrors((x) => ({ ...x, cv: undefined }));
    setCv(f);
  };

  const validate = () => {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = "Please enter your full name.";
    if (!isEmail(form.email)) e.email = "Please enter a valid email address.";
    if (!isUkPhone(form.phone)) e.phone = "Please enter a valid UK mobile number.";
    if (!form.location) e.location = "Please choose a location.";
    if (!form.employment) e.employment = "Please choose one.";
    if (!form.days.length) e.days = "Please choose at least one day.";
    if (mode === "application") {
      if (!form.vacancyId) e.vacancyId = "Please choose a position.";
      if (!form.rightToWork) e.rightToWork = "Please answer this question.";
    } else if (form.position.trim().length < 2) e.position = "Please choose the kind of role you're interested in.";
    if (form.experience.length > 2000) e.experience = "Please keep this under 2000 characters.";
    if (form.additional.length > 2000) e.additional = "Please keep this under 2000 characters.";
    if (!form.consent) e.consent = "Please confirm you have read the privacy notice.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!validate()) return;
    if (!token) return toast.error("Please wait for the security check to finish, then try again.");

    const fd = new FormData();
    fd.append("kind", mode);
    fd.append("website", String(new FormData(ev.currentTarget).get("website") ?? ""));
    fd.append("cf-turnstile-response", token);
    fd.append("name", form.name);
    fd.append("email", form.email);
    fd.append("phone", form.phone);
    fd.append("location", form.location);
    fd.append("employment", form.employment);
    fd.append("days", form.days.join(","));
    fd.append("times", form.times);
    fd.append("experience", form.experience);
    fd.append("additional", form.additional);
    fd.append("consent", form.consent ? "yes" : "");
    if (mode === "application") {
      fd.append("vacancyId", form.vacancyId);
      fd.append("rightToWork", form.rightToWork);
    } else fd.append("position", form.position);
    if (cv) fd.append("cv", cv, cv.name);

    setSending(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/careers/apply`, { method: "POST", body: fd });
      const isJson = (res.headers.get("content-type") || "").includes("json");
      const data = isJson ? await res.json() : null;
      if (!res.ok || !data?.ok) {
        toast.error(data?.error || "Sorry, something went wrong. Please try again or call us.");
        turnstile.current?.reset();
        return;
      }
      setDone({ ref: data.ref, mode, emailed: !!data.confirmationSent });
      setForm(empty);
      setCv(null);
      turnstile.current?.reset();
      setTimeout(() => scrollTo(formRef.current), 0);
    } catch {
      toast.error("Sorry, something went wrong. Please check your connection and try again.");
      turnstile.current?.reset();
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Careers"
        title="Join the Londis team"
        intro="We're always keen to meet friendly, reliable people who love helping customers. Flexible hours available — perfect for students and parents too."
      />

      {/* Two ways in */}
      <section className="relative z-10 -mt-10 pb-4">
        <div className="container grid gap-4 md:grid-cols-2">
          <ChoiceCard
            icon={<Search className="h-6 w-6" />}
            title="Current vacancies"
            text="Explore available positions and apply online."
            action={hasVacancies ? "View vacancies" : "No vacancies right now"}
            disabled={vacancies !== null && !hasVacancies}
            onClick={() => scrollTo(vacRef.current)}
          />
          <ChoiceCard
            icon={<UserPlus className="h-6 w-6" />}
            title="Register your interest"
            text="No suitable vacancy? Register for future roles, temporary shifts and holiday cover."
            action="Register interest"
            onClick={() => startInterest()}
            accent
          />
        </div>
      </section>

      <section className="section pt-10">
        <div className="container grid gap-12 lg:grid-cols-5">
          {/* VACANCIES */}
          <div ref={vacRef} className="scroll-mt-28 space-y-6 lg:col-span-2">
            <h2 className="text-2xl">Current opportunities</h2>
            {vacancies === null && (
              <div className="space-y-4" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} className="card h-44 animate-pulse bg-gray-100" />
                ))}
              </div>
            )}
            {vacancies && !hasVacancies && (
              <div className="card border-2 border-dashed border-brand/30 p-7 text-center">
                <Briefcase className="mx-auto h-9 w-9 text-brand" />
                <h3 className="mt-3 text-xl">No current vacancies</h3>
                <p className="mt-2 text-sm text-ink/75">
                  We are not currently recruiting. However, we are always interested in hearing from talented and
                  motivated people. Register your interest and we may contact you when a suitable opportunity comes up.
                </p>
                <button type="button" onClick={() => startInterest()} className="btn-primary mt-5">
                  Register your interest <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
            {hiring.map((v) => (
              <div key={v.id} className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-3 text-xl">
                    <Briefcase className="h-6 w-6 text-brand" /> {v.title}
                  </h3>
                  <span className="rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                    Now hiring
                  </span>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink/70">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" /> {v.employment}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" /> {v.location}
                  </span>
                </p>
                {v.summary && <p className="mt-3 text-sm text-ink/80">{v.summary}</p>}
                {v.duties.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {v.duties.map((p) => (
                      <li key={p} className="flex gap-2 text-sm text-ink/75">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {p}
                      </li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => startApplication(v)} className="btn-primary mt-5 px-5 py-2.5">
                  Apply now <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            ))}

            {interestRoles.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-lg">Future opportunities</h3>
                <p className="text-sm text-ink/70">
                  Not recruiting for these right now — register your interest and we'll contact you when a place opens.
                </p>
                {interestRoles.map((v) => (
                  <details key={v.id} className="card group p-5 [&_summary::-webkit-details-marker]:hidden">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                      <span>
                        <span className="block font-display text-base font-bold">{v.title}</span>
                        <span className="text-xs text-ink/60">{v.employment}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-sun-light px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#8a5200]">
                        Register interest
                      </span>
                    </summary>
                    {v.summary && <p className="mt-3 text-sm text-ink/80">{v.summary}</p>}
                    {v.duties.length > 0 && (
                      <ul className="mt-3 space-y-1.5">
                        {v.duties.map((p) => (
                          <li key={p} className="flex gap-2 text-sm text-ink/75">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" /> {p}
                          </li>
                        ))}
                      </ul>
                    )}
                    <button type="button" onClick={() => startInterest(v.title)} className="btn-ghost mt-4 px-4 py-2">
                      Register interest <ArrowRight className="h-4 w-4" />
                    </button>
                  </details>
                ))}
              </div>
            )}
            <p className="text-sm text-ink/70">
              Applicants must have the right to work in the UK. Roles involving the sale of age-restricted products
              require applicants to be 18 or over.
            </p>
          </div>

          {/* FORM */}
          <div ref={formRef} className="scroll-mt-28 lg:col-span-3">
            {done ? (
              <ThankYou done={done} onAgain={() => setDone(null)} />
            ) : (
              <form onSubmit={onSubmit} noValidate className="card space-y-6 p-7 md:p-9">
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                <div>
                  <h2 className="text-2xl">{mode === "application" ? "Apply now" : "Register your interest"}</h2>
                  <p className="mt-1 text-sm text-ink/70">
                    {mode === "application"
                      ? "Takes about 3 minutes. Fields marked * are required."
                      : "Not seeing the right role? Leave your details and we'll be in touch when something suitable comes up."}
                  </p>
                </div>

                <div role="tablist" aria-label="Choose form" className="grid grid-cols-2 rounded-full bg-gray-100 p-1">
                  {(
                    [
                      ["application", "Apply for a vacancy"],
                      ["interest", "Register interest"],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      role="tab"
                      aria-selected={mode === m}
                      disabled={m === "application" && !hasVacancies}
                      onClick={() => {
                        setMode(m);
                        setErrors({});
                      }}
                      className={`rounded-full px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                        mode === m ? "bg-white text-brand shadow" : "text-ink/70 hover:text-ink"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <Group title="About you">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="name" label="Full name *" error={errors.name} className="sm:col-span-2">
                      <input id="name" className="input" value={form.name} onChange={set("name")} autoComplete="name" />
                    </Field>
                    <Field id="email" label="Email address *" error={errors.email}>
                      <input
                        id="email"
                        type="email"
                        className="input"
                        value={form.email}
                        onChange={set("email")}
                        autoComplete="email"
                      />
                    </Field>
                    <Field id="phone" label="Mobile number *" error={errors.phone}>
                      <input
                        id="phone"
                        type="tel"
                        className="input"
                        value={form.phone}
                        onChange={set("phone")}
                        autoComplete="tel"
                        placeholder="07…"
                      />
                    </Field>
                  </div>
                </Group>

                <Group title={mode === "application" ? "The role" : "What you're looking for"}>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {mode === "application" ? (
                      <Field id="vacancyId" label="Position applying for *" error={errors.vacancyId}>
                        <select id="vacancyId" className="input" value={form.vacancyId} onChange={set("vacancyId")}>
                          <option value="">Choose a position…</option>
                          {hiring.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.title} — {v.employment}
                            </option>
                          ))}
                        </select>
                      </Field>
                    ) : (
                      <Field id="position" label="Role you're interested in *" error={errors.position}>
                        <select id="position" className="input" value={form.position} onChange={set("position")}>
                          <option value="">Choose a role…</option>
                          {[...hiring, ...interestRoles].map((v) => (
                            <option key={v.id} value={v.title}>
                              {v.title}
                            </option>
                          ))}
                          <option value={ANY_POSITION}>{ANY_POSITION}</option>
                        </select>
                      </Field>
                    )}
                    <Field id="location" label="Preferred branch *" error={errors.location}>
                      <select id="location" className="input" value={form.location} onChange={set("location")}>
                        {[CAREERS_BIZ.londis].map((b) => (
                          <option key={b}>{b}</option>
                        ))}
                      </select>
                    </Field>
                    <fieldset className="sm:col-span-2">
                      <legend className="label">Employment type *</legend>
                      <div className="flex flex-wrap gap-2">
                        {EMPLOYMENT.map((e) => (
                          <Chip
                            key={e}
                            type="radio"
                            name="employment"
                            checked={form.employment === e}
                            onChange={() => setForm((f) => ({ ...f, employment: e }))}
                            label={e}
                          />
                        ))}
                      </div>
                      {errors.employment && <p className="error">{errors.employment}</p>}
                    </fieldset>
                  </div>
                </Group>

                <Group title="Availability">
                  <fieldset>
                    <legend className="label">Days you can work *</legend>
                    <div className="flex flex-wrap gap-2">
                      {DAYS.map((d) => (
                        <Chip
                          key={d}
                          type="checkbox"
                          name="days"
                          checked={form.days.includes(d)}
                          onChange={() => toggleDay(d)}
                          label={d}
                          title={DAY_NAMES[d]}
                        />
                      ))}
                    </div>
                    {errors.days && <p className="error">{errors.days}</p>}
                  </fieldset>
                  <Field id="times" label="Times you can work">
                    <input
                      id="times"
                      className="input"
                      value={form.times}
                      onChange={set("times")}
                      maxLength={200}
                      placeholder="e.g. Evenings after 5pm, weekends all day"
                    />
                  </Field>
                </Group>

                <Group title="Experience">
                  <Field id="experience" label="Previous work experience" error={errors.experience}>
                    <textarea
                      id="experience"
                      rows={4}
                      className="input"
                      value={form.experience}
                      onChange={set("experience")}
                      placeholder="Retail, tills, customer service, stock — or tell us about you if this is your first job."
                    />
                  </Field>

                  {mode === "application" && (
                    <fieldset>
                      <legend className="label">Do you have the right to work in the UK? *</legend>
                      <div className="flex gap-2">
                        {["Yes", "No"].map((v) => (
                          <Chip
                            key={v}
                            type="radio"
                            name="rightToWork"
                            checked={form.rightToWork === v}
                            onChange={() => setForm((f) => ({ ...f, rightToWork: v }))}
                            label={v}
                          />
                        ))}
                      </div>
                      {errors.rightToWork && <p className="error">{errors.rightToWork}</p>}
                      <p className="mt-2 text-xs text-ink/60">
                        This is an initial declaration only. Please don't send passport, visa or National Insurance
                        details — we only check documents if we offer you a job.
                      </p>
                    </fieldset>
                  )}

                  <div>
                    <span className="label">CV {mode === "interest" && "(optional)"}</span>
                    {cv ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-light px-4 py-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <FileText className="h-5 w-5 shrink-0 text-brand" />
                          <span className="truncate">{cv.name}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setCv(null)}
                          className="rounded-full p-1 hover:bg-white"
                          aria-label="Remove CV"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-gray-300 px-4 py-4 text-sm text-ink/70 transition hover:border-brand hover:text-ink">
                        <Upload className="h-5 w-5 text-brand" />
                        <span>
                          <span className="font-semibold text-ink">Upload your CV</span> — PDF or Word, up to{" "}
                          {CV_MAX_MB} MB {mode === "application" && "(optional, but it helps)"}
                        </span>
                        <input
                          type="file"
                          className="sr-only"
                          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                          onChange={onCv}
                        />
                      </label>
                    )}
                    {errors.cv && <p className="error">{errors.cv}</p>}
                  </div>

                  <Field id="additional" label="Anything else you'd like us to know?" error={errors.additional}>
                    <textarea
                      id="additional"
                      rows={3}
                      className="input"
                      value={form.additional}
                      onChange={set("additional")}
                    />
                  </Field>
                </Group>

                <div className="space-y-4 border-t pt-6">
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={form.consent}
                      onChange={(e) => setForm((f) => ({ ...f, consent: e.target.checked }))}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
                    />
                    <span>
                      I have read the{" "}
                      <Link to="/privacy#careers" className="font-semibold text-brand underline" target="_blank">
                        applicant privacy notice
                      </Link>{" "}
                      and agree to {site.storeName} using my details to consider me for work.{" "}
                      {mode === "interest" && "My details will be kept for up to 6 months."} *
                    </span>
                  </label>
                  {errors.consent && <p className="error">{errors.consent}</p>}

                  <Turnstile ref={turnstile} onToken={setToken} />

                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <button type="submit" disabled={sending} className="btn-primary w-full sm:w-auto">
                      {sending && <Loader2 className="h-4 w-4 animate-spin" />}
                      {mode === "application" ? "Submit application" : "Register my interest"}
                    </button>
                    <IcoBadge tone="light" />
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function ChoiceCard({
  icon,
  title,
  text,
  action,
  onClick,
  accent,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  action: string;
  onClick: () => void;
  accent?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="card group flex items-start gap-4 p-6 text-left transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-default disabled:hover:translate-y-0 disabled:hover:shadow-card"
    >
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${accent ? "bg-sun-light text-sun" : "bg-brand-light text-brand"}`}
      >
        {icon}
      </span>
      <span>
        <span className="block font-display text-lg font-bold">{title}</span>
        <span className="mt-1 block text-sm text-ink/70">{text}</span>
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand">
          {action} {!disabled && <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />}
        </span>
      </span>
    </button>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-5">
      <legend className="text-xs font-bold uppercase tracking-[0.14em] text-brand">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({
  id,
  label,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function Chip({
  type,
  name,
  checked,
  onChange,
  label,
  title,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  title?: string;
}) {
  return (
    <label
      title={title}
      className={`cursor-pointer select-none rounded-full border px-4 py-2 text-sm font-medium transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
        checked ? "border-brand bg-brand text-white" : "border-gray-300 bg-white hover:border-brand"
      }`}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="sr-only" />
      {label}
    </label>
  );
}

function ThankYou({ done, onAgain }: { done: { ref: string; mode: Mode; emailed: boolean }; onAgain: () => void }) {
  return (
    <div className="card p-8 text-center md:p-10" role="status">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-light text-brand">
        <Sparkles className="h-8 w-8" />
      </span>
      <h2 className="mt-5 text-2xl">
        {done.mode === "application" ? "Thank you for your application" : "Thanks for registering your interest"}
      </h2>
      <p className="mx-auto mt-3 max-w-md text-ink/75">
        {done.mode === "application"
          ? "We've received your application. If your experience and availability match what we need, a member of our team will contact you."
          : "We'll keep your details on file for up to 6 months and may contact you when a suitable role, shift or holiday cover comes up."}
      </p>
      {done.ref && (
        <p className="mx-auto mt-6 inline-block rounded-xl bg-gray-50 px-5 py-3 text-sm">
          Your reference: <strong className="font-mono text-base">{done.ref}</strong>
        </p>
      )}
      <p className="mt-3 text-sm text-ink/60">
        {done.emailed
          ? "We've also emailed you a confirmation."
          : "Please keep this reference. To update or withdraw your details, email "}
        {!done.emailed && (
          <a href={emailHref("Careers")} className="font-semibold text-brand underline">
            {site.email}
          </a>
        )}
        {!done.emailed && "."}
      </p>
      <button type="button" onClick={onAgain} className="btn-ghost mt-6 px-5 py-2.5">
        Send another
      </button>
    </div>
  );
}
