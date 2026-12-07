import { DEFAULT_TITLE } from "@/lib/usePageMeta";
import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import Candidates from "./admin/Candidates";
import Roles from "./admin/Roles";
import Overview, { type Section } from "./admin/Overview";
import Security from "./admin/Security";
import Visitors from "./admin/Visitors";
import Reviews from "./admin/Reviews";
import GooglePosts from "./admin/GooglePosts";
import BizContentEditor from "./admin/BizContentEditor";
import GoogleProfileEditor from "./admin/GoogleProfileEditor";
import DealsEditor from "./admin/DealsEditor";
import TeamAccounts from "./admin/TeamAccounts";
import Marketing from "./admin/Marketing";
import type { DealBiz } from "@/config/deals";
import GoogleSync, { useGoogleStatus } from "./admin/GoogleSync";
import BranchPicker from "./admin/BranchPicker";
import BizOverview from "./admin/BizOverview";
import BizEditor from "./admin/BizEditor";
import { LONDIS, PROFILES } from "./admin/profile";
import { confirmDelete, setAdminBiz } from "./admin/api";
import { BUSINESSES, isBizId } from "@/config/businesses";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import "./admin/admin.css";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  CalendarPlus,
  Clock,
  Copy,
  ExternalLink,
  LayoutDashboard,
  Loader2,
  LogOut,
  Star,
  BarChart3,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  MoreHorizontal,
  X,
  FileText,
  MapPin,
  BadgePercent,
  Megaphone,
  UserCog,
} from "lucide-react";
import { mergeSettings, useSettings, type Settings } from "@/lib/settings";
import { validateSettings } from "@/lib/validateSettings";
import type { SeasonalHours, Service } from "@/config/site";
import Logo from "@/components/Logo";
import { SERVICE_ICONS } from "@/components/ServiceLogo";

/**
 * Admin page. Login is handled by Cloudflare Access before this page even loads
 * (Google Workspace sign-in with 2-Step Verification); the Worker checks that login again on every request.
 */

type Status = "checking" | "ok" | "signed-out" | "forbidden" | "not-configured" | "unavailable";

const API = `${import.meta.env.BASE_URL}api/admin`;

async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; body: T | null }> {
  const res = await fetch(`${API}${path}`, { credentials: "same-origin", ...init });
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  return { status: res.status, body: isJson ? ((await res.json()) as T) : null };
}

const todayISO = () => new Date().toISOString().slice(0, 10);

type SectionDef = { key: Section; label: string; short: string; icon: typeof Clock; group: string };

/** One menu for every business, grouped so it's easy to find things. Careers only where the website has jobs. */
function sectionsFor(careers: boolean, content: boolean, role: string): SectionDef[] {
  const deals: SectionDef = { key: "deals", label: "Deals & posters", short: "Deals", icon: BadgePercent, group: "Promotions" };
  const marketing: SectionDef = { key: "marketing", label: "Marketing", short: "Marketing", icon: Megaphone, group: "Promotions" };
  const security: SectionDef = { key: "security", label: "Login & security", short: "Security", icon: ShieldCheck, group: "Account" };
  if (role === "promotions") return [deals, marketing, security];
  return [
    { key: "overview", label: "Overview", short: "Home", icon: LayoutDashboard, group: "" },
    { key: "google", label: "Google profile", short: "Profile", icon: MapPin, group: "Google" },
    { key: "reviews", label: "Posts & reviews", short: "Reviews", icon: Star, group: "Google" },
    { key: "visitors", label: "Visitors", short: "Visitors", icon: BarChart3, group: "Google" },
    deals,
    marketing,
    { key: "hours", label: "Hours & services", short: "Hours", icon: Clock, group: "Website" },
    ...(content ? [{ key: "content" as Section, label: "Website content", short: "Content", icon: FileText, group: "Website" }] : []),
    ...(careers
      ? [
          { key: "candidates" as Section, label: "Candidates", short: "People", icon: Users, group: "Team" },
          { key: "roles" as Section, label: "Job roles", short: "Roles", icon: Briefcase, group: "Team" },
        ]
      : []),
    ...(role === "owner" ? [{ key: "users" as Section, label: "Team logins", short: "Team", icon: UserCog, group: "Account" }] : []),
    security,
  ];
}

export default function Admin() {
  const [status, setStatus] = useState<Status>("checking");
  const [email, setEmail] = useState("");
  const [businesses, setBusinesses] = useState<string[]>(["londis"]);
  const [role, setRole] = useState("owner");
  const [more, setMore] = useState(false);
  const [params, setParams] = useSearchParams();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("admin:sidebar") === "collapsed";
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem("admin:sidebar", c ? "open" : "collapsed");
      } catch {
        // ignore
      }
      return !c;
    });
  const item = `flex w-full items-center gap-3 rounded-xl py-2 text-sm transition ${collapsed ? "justify-center px-0" : "px-3"}`;
  // Which business is open: ?b=western / ?b=nrp, else Londis (business-only admins always get their own)
  const wanted = params.get("b") ?? "londis";
  const current = businesses.includes(wanted) ? wanted : businesses[0];
  const biz = isBizId(current) ? current : null;
  const sections = biz ? sectionsFor(BUSINESSES[biz].careers, true, role) : sectionsFor(true, false, role);
  // Every admin request for this screen goes to the chosen business
  setAdminBiz(biz ?? "");
  const raw = params.get("tab");
  // "recruitment" is the old name used in notification emails
  const section: Section =
    raw === "recruitment" && sections.some((x) => x.key === "candidates")
      ? "candidates"
      : sections.some((x) => x.key === raw)
        ? (raw as Section)
        : sections[0].key;
  const openId = Number(params.get("id")) || undefined;
  const go = (s: Section, id?: number) => {
    const p: Record<string, string> = biz ? { b: biz } : {};
    if (s !== sections[0].key) p.tab = s;
    if (id) p.id = String(id);
    setParams(p);
    window.scrollTo({ top: 0 });
  };
  const switchTo = (b: string) => {
    setParams(b === "londis" ? {} : { b });
    window.scrollTo({ top: 0 });
  };

  // Admin-only head tags: no indexing, and "Add to Home Screen" as the Londis Admin app
  useEffect(() => {
    const tags: HTMLElement[] = [];
    const add = (tag: "meta" | "link", attrs: Record<string, string>) => {
      const el = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      document.head.appendChild(el);
      tags.push(el);
    };
    add("meta", { name: "robots", content: "noindex, nofollow" });
    // Point the page's own manifest/icon links at the admin app (the server already does this for /admin;
    // this covers arriving here by clicking a link inside the website).
    const swaps: [HTMLLinkElement, string][] = [];
    const swap = (sel: string, href: string, rel: string) => {
      const el = document.querySelector<HTMLLinkElement>(sel);
      if (el) {
        swaps.push([el, el.getAttribute("href") ?? ""]);
        el.setAttribute("href", href);
      } else add("link", { rel, href });
    };
    swap('link[rel="manifest"]', "/admin-app/manifest.webmanifest", "manifest");
    swap('link[rel="apple-touch-icon"]', "/admin-app/apple-touch-icon.png?v=2", "apple-touch-icon");
    add("meta", { name: "apple-mobile-web-app-title", content: "Londis Admin" });
    add("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
    add("meta", { name: "mobile-web-app-capable", content: "yes" });
    add("meta", { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" });
    // Swap the site's theme colour for the admin's dark green while here
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prevTheme = theme?.content;
    if (theme) theme.content = "#0B0D0C";
    else add("meta", { name: "theme-color", content: "#0B0D0C" });
    // Dark behind the iPhone status bar / pull-to-refresh area, so the top never shows a light strip
    const html = document.documentElement;
    const prevBg = html.style.backgroundColor;
    html.style.backgroundColor = "#0B0D0C";
    const prevTitle = document.title;
    document.title = "Londis Admin";
    return () => {
      tags.forEach((t) => t.remove());
      swaps.forEach(([el, href]) => el.setAttribute("href", href));
      if (theme && prevTheme) theme.content = prevTheme;
      document.title = prevTitle === "Londis Admin" ? DEFAULT_TITLE : prevTitle;
      html.style.backgroundColor = prevBg;
    };
  }, []);

  useEffect(() => {
    api<{ email?: string; error?: string; businesses?: string[]; role?: string }>("/me")
      .then(({ status: code, body }) => {
        if (code === 200 && body?.email) {
          setEmail(body.email);
          if (body.businesses?.length) setBusinesses(body.businesses);
          if (body.role) setRole(body.role);
          setStatus("ok");
        } else if (!body) setStatus("unavailable");
        else if (code === 401) setStatus("signed-out");
        else if (code === 403) setStatus("forbidden");
        else setStatus("not-configured");
      })
      .catch(() => setStatus("unavailable"));
  }, []);

  if (status !== "ok")
    return (
      <div className="admin-ui min-h-screen bg-gray-50">
        <header className="border-b bg-white">
          <div className="container flex h-20 items-center justify-between">
            <Logo />
            <Link to="/" className="text-sm font-medium text-ink/70 hover:text-ink">
              View website
            </Link>
          </div>
        </header>
        <main className="container max-w-3xl py-10">
          {status === "checking" ? <Spinner /> : <Notice status={status} />}
        </main>
      </div>
    );

  const initials = email.slice(0, 2).toUpperCase();
  const siteUrl = biz ? BUSINESSES[biz].publicUrl : "/";
  // Phone tab bar: the 4 most used sections; everything else is under "More"
  const MAIN: Section[] = role === "promotions" ? ["deals", "marketing", "security"] : ["overview", "deals", "marketing", "reviews"];
  const tabs = MAIN.map((k) => sections.find((x) => x.key === k)).filter((x): x is SectionDef => !!x);
  const extra = sections.filter((x) => !MAIN.includes(x.key));
  const inMore = extra.some((x) => x.key === section);
  const iconBtn =
    "grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95";

  return (
    <div className="admin-ui min-h-screen bg-[#F4F6F5] lg:flex">
      {/* Sidebar (desktop) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col bg-[#0B0D0C] text-white transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <div
          className={`flex items-center pb-5 pt-6 ${collapsed ? "flex-col gap-3 px-3" : "justify-between gap-2 px-4"}`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <img src="/admin-app/icon-192.png?v=2" alt="" className="h-10 w-10 shrink-0 rounded-xl shadow-lg" />
            {!collapsed && <span className="truncate text-lg font-extrabold tracking-tight">Admin</span>}
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
        </div>
        <div className={`mb-5 ${collapsed ? "px-3" : "px-3"}`}>
          <BranchPicker
            value={current}
            options={businesses}
            onChange={switchTo}
            variant={collapsed ? "collapsed" : "sidebar"}
          />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Admin sections">
          {sections.map(({ key, label, icon: Icon, group }, i) => (
            <div key={key}>
              {group && group !== sections[i - 1]?.group && (
                collapsed ? (
                  <div className="mx-3 my-2 border-t border-white/10" aria-hidden />
                ) : (
                  <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">{group}</p>
                )
              )}
            <button
              key={key}
              type="button"
              onClick={() => go(key)}
              aria-current={section === key ? "page" : undefined}
              title={collapsed ? label : undefined}
              aria-label={collapsed ? label : undefined}
              className={`${item} font-semibold ${
                section === key
                  ? "bg-[#F29100] text-[#0B0D0C] shadow-sm"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" /> {!collapsed && label}
            </button>
            </div>
          ))}
        </nav>
        <div className="space-y-1 border-t border-white/10 p-3">
          <a
            href={siteUrl}
            target={biz ? "_blank" : undefined}
            rel="noopener noreferrer"
            title={collapsed ? "View website" : undefined}
            aria-label={collapsed ? "View website" : undefined}
            className={`${item} text-white/80 hover:bg-white/10`}
          >
            <ExternalLink className="h-4 w-4 shrink-0" /> {!collapsed && "View website"}
          </a>
          <button
            type="button"
            onClick={() => location.reload()}
            title={collapsed ? "Refresh" : undefined}
            aria-label={collapsed ? "Refresh" : undefined}
            className={`${item} text-white/80 hover:bg-white/10`}
          >
            <RefreshCw className="h-4 w-4 shrink-0" /> {!collapsed && "Refresh"}
          </button>
          <a
            href="/cdn-cgi/access/logout"
            title={collapsed ? "Sign out" : undefined}
            aria-label={collapsed ? "Sign out" : undefined}
            className={`${item} text-white/80 hover:bg-white/10`}
          >
            <LogOut className="h-4 w-4 shrink-0" /> {!collapsed && "Sign out"}
          </a>
          <div className={`flex items-center gap-3 pt-3 ${collapsed ? "justify-center" : "px-3"}`} title={email}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold">
              {initials}
            </span>
            {!collapsed && <span className="truncate text-xs text-white/70">{email}</span>}
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar (phone / installed app): solid dark, reaches under the iPhone status bar */}
        <header className="sticky top-0 z-30 bg-[#0B0D0C] pt-[env(safe-area-inset-top)] text-white shadow-[0_1px_0_rgba(255,255,255,0.06)] lg:hidden">
          <div className="flex h-[58px] items-center justify-between gap-3 px-4">
            <BranchPicker value={current} options={businesses} onChange={switchTo} variant="header" />
            <span className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={() => location.reload()} className={iconBtn} aria-label="Refresh">
                <RefreshCw className="h-4 w-4" />
              </button>
              <a href="/cdn-cgi/access/logout" className={iconBtn} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </a>
            </span>
          </div>
        </header>

        {/* Bottom tabs (phone / installed app): 4 main sections + More */}
        <nav
          className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0B0D0C] pb-[var(--safe-b)] lg:hidden"
          aria-label="Admin sections"
        >
          <div className="grid h-[var(--tabbar-h)] grid-cols-5">
            {tabs.map(({ key, short, icon: Icon }) => {
              const on = section === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => go(key)}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide transition ${
                    on ? "font-bold text-[#F29100]" : "font-medium text-white/55"
                  }`}
                >
                  {on && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-[#F29100]" />}
                  <Icon className="h-[21px] w-[21px]" strokeWidth={on ? 2.25 : 1.75} />
                  {short}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMore(true)}
              aria-haspopup="dialog"
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide transition ${
                inMore ? "font-bold text-[#F29100]" : "font-medium text-white/55"
              }`}
            >
              {inMore && <span className="absolute top-0 h-[3px] w-8 rounded-b-full bg-[#F29100]" />}
              <MoreHorizontal className="h-[21px] w-[21px]" strokeWidth={inMore ? 2.25 : 1.75} />
              More
            </button>
          </div>
        </nav>

        {more &&
          createPortal(
            <div
              className="admin-ui fixed inset-0 z-[60] flex items-end lg:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="More"
            >
              <button
                type="button"
                aria-label="Close"
                className="absolute inset-0 bg-black/55"
                onClick={() => setMore(false)}
              />
              <div className="relative w-full rounded-t-[28px] bg-white pb-[max(1rem,env(safe-area-inset-bottom))] text-ink shadow-2xl">
                <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-gray-300" />
                <div className="flex items-center justify-between px-5 pb-1 pt-3">
                  <h2 className="text-lg font-extrabold tracking-tight">More</h2>
                  <button
                    type="button"
                    onClick={() => setMore(false)}
                    className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-ink/70"
                    aria-label="Close"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2.5 px-4 pb-2 pt-2">
                  {extra.map(({ key, label, icon: Icon }) => {
                    const on = section === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setMore(false);
                          go(key);
                        }}
                        className={`flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center text-[13px] font-semibold leading-tight transition ${
                          on ? "bg-[#F29100]/15 text-[#0B0D0C] ring-2 ring-[#F29100]" : "bg-gray-50 active:bg-gray-100"
                        }`}
                      >
                        <span
                          className={`grid h-11 w-11 place-items-center rounded-full ${on ? "bg-[#F29100] text-[#0B0D0C]" : "bg-brand text-white"}`}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        {label}
                      </button>
                    );
                  })}
                  <a
                    href={siteUrl}
                    target={biz ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-2 rounded-2xl bg-gray-50 px-2 py-4 text-center text-[13px] font-semibold leading-tight active:bg-gray-100"
                  >
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-[#0B0D0C] text-white">
                      <ExternalLink className="h-5 w-5" />
                    </span>
                    View website
                  </a>
                  <a
                    href="/cdn-cgi/access/logout"
                    className="flex flex-col items-center gap-2 rounded-2xl bg-gray-50 px-2 py-4 text-center text-[13px] font-semibold leading-tight active:bg-gray-100"
                  >
                    <span className="grid h-11 w-11 place-items-center rounded-full bg-[#0B0D0C] text-white">
                      <LogOut className="h-5 w-5" />
                    </span>
                    Sign out
                  </a>
                </div>
                <p className="truncate px-5 pt-1 text-center text-xs text-ink/50">Signed in as {email}</p>
              </div>
            </div>,
            document.body,
          )}

        <main
          className={`mx-auto px-4 pb-28 pt-6 md:px-8 md:pt-10 lg:pb-10 ${section === "hours" || section === "content" || section === "users" ? "max-w-4xl" : section === "deals" || section === "marketing" ? "max-w-7xl" : "max-w-6xl"}`}
        >
          {section === "deals" && <DealsEditor key={current} biz={current as DealBiz} />}
          {section === "users" && <TeamAccounts />}
          {section === "marketing" && <Marketing key={current} biz={current as DealBiz} owner={role === "owner"} />}
          {biz ? (
            <>
              {section === "overview" && <BizOverview biz={biz} email={email} go={go} />}
              {section === "google" && <GoogleProfileEditor key={biz} profile={PROFILES[biz]} />}
              {section === "visitors" && <Visitors q={`?b=${biz}`} />}
              {section === "reviews" && (
                <div className="space-y-10">
                  <GooglePosts profile={PROFILES[biz]} />
                  <Reviews profile={PROFILES[biz]} />
                </div>
              )}
              {section === "hours" && <BizEditor biz={biz} />}
              {section === "content" && <BizContentEditor biz={biz} />}
              {section === "candidates" && <Candidates key={biz} openId={openId} />}
              {section === "roles" && <Roles key={biz} />}
              {section === "security" && <Security email={email} />}
            </>
          ) : (
            <>
              {section === "overview" && <Overview email={email} go={go} />}
              {section === "google" && <GoogleProfileEditor profile={LONDIS} />}
              {section === "hours" && <Editor email={email} />}
              {section === "candidates" && <Candidates openId={openId} />}
              {section === "roles" && <Roles />}
              {section === "security" && <Security email={email} />}
              {section === "visitors" && <Visitors />}
              {section === "reviews" && (
                <div className="space-y-10">
                  <GooglePosts />
                  <Reviews />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <div className="grid place-items-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-ink/70" />
    </div>
  );
}

function Notice({ status }: { status: Exclude<Status, "checking" | "ok"> }) {
  const text: Record<typeof status, { title: string; body: ReactNode }> = {
    "signed-out": {
      title: "Please sign in",
      body: <>Your sign-in has expired. Reload this page to sign in again with your Google account.</>,
    },
    forbidden: {
      title: "Not an admin account",
      body: (
        <>
          <span className="block">You're signed in, but this email isn't on the admin list. Ask the site owner to add it under Team logins.</span>
          <a href="/cdn-cgi/access/logout" className="btn-primary mt-5 inline-flex px-5 py-2.5">
            Sign in with a different email
          </a>
        </>
      ),
    },
    "not-configured": {
      title: "Admin login not set up yet",
      body: (
        <>
          The admin needs Cloudflare Access. Follow <strong>"Admin area (Cloudflare)"</strong> in the project README.
        </>
      ),
    },
    unavailable: {
      title: "Admin not available here",
      body: (
        <>
          The admin works on the live site on Cloudflare (for example <code>friendsfood.co.uk/admin</code>). Locally,
          run <code>npm run dev:cf</code>. Until then the website uses the defaults in <code>src/config/site.ts</code>.
        </>
      ),
    },
  };
  const t = text[status];
  return (
    <div className="card space-y-3 p-8">
      <h1 className="flex items-center gap-2 text-2xl">
        <ShieldCheck className="h-6 w-6 text-brand" /> {t.title}
      </h1>
      <p className="text-ink/70">{t.body}</p>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
  action,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  action?: ReactNode;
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

function validate(s: Settings): string | null {
  for (const h of s.hours) {
    if (!h.closed && (!h.open || !h.close)) return `${h.day}: enter opening and closing times.`;
    if (!h.closed && h.open >= h.close) return `${h.day}: closing time must be after opening time.`;
  }
  for (const x of s.seasonalHours) {
    const label = x.name || "A seasonal entry";
    if (!x.name.trim()) return "Every seasonal entry needs a name.";
    if (x.date === undefined && (!x.from || !x.to)) return `${label}: choose a start and end date.`;
    if (x.date === "") return `${label}: choose a date.`;
    if (x.from && x.to && x.from > x.to) return `${label}: end date is before start date.`;
    if (!x.closed && (!x.open || !x.close)) return `${label}: enter times or tick Closed.`;
    if (!x.closed && x.open! >= x.close!) return `${label}: closing time must be after opening time.`;
  }
  for (const sv of s.services) if (!sv.name.trim()) return "Every service needs a name.";
  return null;
}

function Editor({ email }: { email: string }) {
  const { reload } = useSettings();
  const google = useGoogleStatus();
  const [s, setS] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const [lastSaved, setLastSaved] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });

  useEffect(() => {
    api<{ data: Partial<Settings> | null; updatedAt: string | null; updatedBy: string | null }>("/settings")
      .then(({ status: code, body }) => {
        if (code !== 200 || !body) throw new Error();
        setS(mergeSettings(body.data));
        setLastSaved({ at: body.updatedAt, by: body.updatedBy });
      })
      .catch(() => {
        toast.error("Couldn't load saved settings — showing defaults.");
        setS(mergeSettings(null));
      });
  }, []);

  if (!s) return <Spinner />;

  const update = (fn: (d: Settings) => Settings) => {
    setS((cur) => (cur ? fn(structuredClone(cur)) : cur));
    setDirty(true);
  };

  const save = async () => {
    const err = validate(s);
    if (err) return toast.error(err);
    const checked = validateSettings(s);
    if (!checked.ok) return toast.error(checked.error);
    setSaving(true);
    try {
      const { status: code, body } = await api<{
        error?: string;
        updatedAt?: string;
        updatedBy?: string;
        google?: { ok: boolean; error?: string } | null;
      }>("/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(checked.value),
      });
      if (code !== 200) throw new Error(body?.error || "Save failed");
      await reload();
      setDirty(false);
      setLastSaved({ at: body?.updatedAt ?? null, by: body?.updatedBy ?? null });
      const g = body?.google;
      if (g?.ok) toast.success("Saved — website and Google updated.");
      else if (g)
        toast.warning("Saved on the website, but Google didn't update.", {
          description: g.error,
          duration: 15000,
        });
      else
        toast.success("Saved — the website updates within a minute.", {
          description: "If you changed opening hours, update them on Google too.",
          duration: 12000,
          action: {
            label: "Open Google",
            onClick: () => window.open("https://business.google.com/locations", "_blank", "noopener,noreferrer"),
          },
        });
      google.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const setSeasonal = (i: number, patch: Partial<SeasonalHours>) =>
    update((d) => {
      d.seasonalHours[i] = { ...d.seasonalHours[i], ...patch };
      return d;
    });
  const setService = (i: number, patch: Partial<Service>) =>
    update((d) => {
      d.services[i] = { ...d.services[i], ...patch };
      return d;
    });
  const moveService = (i: number, dir: -1 | 1) =>
    update((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.services.length) return d;
      [d.services[i], d.services[j]] = [d.services[j], d.services[i]];
      return d;
    });

  return (
    <div className="space-y-8 pb-28">
      <div>
        <h1 className="text-3xl">Hours & services</h1>
        <p className="mt-1 text-sm text-ink/70">
          Signed in as {email}. Changes go live within a minute of pressing Save.
          {lastSaved.at && (
            <>
              {" "}
              Last saved {new Date(lastSaved.at).toLocaleString("en-GB")}
              {lastSaved.by ? ` by ${lastSaved.by}` : ""}.
            </>
          )}
        </p>
      </div>

      <GoogleSync status={google.status} reload={google.reload} />

      {/* WEEKLY HOURS */}
      <Section
        title="Weekly opening hours"
        hint="Your normal hours, shown every week."
        action={
          <button
            className="btn border border-gray-300 bg-white px-4 py-2 hover:bg-gray-100"
            onClick={() =>
              update((d) => {
                const mon = d.hours.find((h) => h.day === "Monday")!;
                d.hours = d.hours.map((h) => (["Saturday", "Sunday"].includes(h.day) ? h : { ...mon, day: h.day }));
                return d;
              })
            }
          >
            <Copy className="h-4 w-4" /> Copy Monday to weekdays
          </button>
        }
      >
        <div className="divide-y divide-gray-100">
          {s.hours.map((h, i) => (
            <div
              key={h.day}
              className="grid grid-cols-[6.5rem_1fr] items-center gap-3 py-3 sm:grid-cols-[8rem_auto_1fr]"
            >
              <span className="font-semibold">{h.day}</span>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-ink"
                  checked={!!h.closed}
                  onChange={(e) => update((d) => ((d.hours[i].closed = e.target.checked), d))}
                />
                Closed
              </label>
              {!h.closed && (
                <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                  <input
                    type="time"
                    className="input max-w-[9rem]"
                    value={h.open}
                    onChange={(e) => update((d) => ((d.hours[i].open = e.target.value), d))}
                    aria-label={`${h.day} opening time`}
                  />
                  <span className="text-ink/70">to</span>
                  <input
                    type="time"
                    className="input max-w-[9rem]"
                    value={h.close}
                    onChange={(e) => update((d) => ((d.hours[i].close = e.target.value), d))}
                    aria-label={`${h.day} closing time`}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      {/* SEASONAL HOURS */}
      <Section
        title="Seasonal & holiday hours"
        hint="Shown on the site 30 days before, with a banner 14 days before. They replace normal hours on the day and disappear once the date has passed."
        action={
          <button
            className="btn-primary px-4 py-2"
            onClick={() =>
              update((d) => (d.seasonalHours.push({ name: "", date: todayISO(), open: "09:00", close: "21:00" }), d))
            }
          >
            <CalendarPlus className="h-4 w-4" /> Add
          </button>
        }
      >
        {s.seasonalHours.length === 0 && <p className="text-sm text-ink/70">No seasonal hours yet.</p>}
        <div className="space-y-4">
          {s.seasonalHours.map((x, i) => {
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
                    onChange={(e) => setSeasonal(i, { name: e.target.value })}
                    aria-label="Name"
                  />
                  {past && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold">Past</span>}
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-red-50 hover:text-red-700"
                    onClick={() => confirmDelete("these holiday hours") && update((d) => (d.seasonalHours.splice(i, 1), d))}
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
                        ? setSeasonal(i, { date: undefined, from: x.date || todayISO(), to: x.date || todayISO() })
                        : setSeasonal(i, { date: x.from || todayISO(), from: undefined, to: undefined })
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
                        onChange={(e) => setSeasonal(i, { from: e.target.value })}
                        aria-label="From"
                      />
                      <span className="text-ink/70">to</span>
                      <input
                        type="date"
                        className="input w-auto"
                        value={x.to ?? ""}
                        onChange={(e) => setSeasonal(i, { to: e.target.value })}
                        aria-label="To"
                      />
                    </>
                  ) : (
                    <input
                      type="date"
                      className="input w-auto"
                      value={x.date}
                      onChange={(e) => setSeasonal(i, { date: e.target.value })}
                      aria-label="Date"
                    />
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="h-5 w-5 accent-ink"
                      checked={!!x.closed}
                      onChange={(e) =>
                        setSeasonal(i, { closed: e.target.checked, open: x.open || "09:00", close: x.close || "21:00" })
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
                        onChange={(e) => setSeasonal(i, { open: e.target.value })}
                        aria-label="Opens"
                      />
                      <span className="text-ink/70">to</span>
                      <input
                        type="time"
                        className="input w-auto"
                        value={x.close ?? ""}
                        onChange={(e) => setSeasonal(i, { close: e.target.value })}
                        aria-label="Closes"
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      {/* WEBSITE OPTIONS */}
      <Section
        title="Google reviews on the website"
        hint="Shows your Google star rating and the latest reviews on the home page. Needs Google Search & Maps connected above."
      >
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3">
          <span>
            <span className="block font-semibold">Show Google reviews</span>
            <span className="text-sm text-ink/60">
              {s.showGoogleReviews ? "Visible on the home page" : "Hidden — only the “Leave us a review” buttons show"}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={s.showGoogleReviews}
            onChange={(e) =>
              update((d) => {
                d.showGoogleReviews = e.target.checked;
                return d;
              })
            }
          />
          <span
            aria-hidden
            className="relative h-7 w-12 shrink-0 rounded-full bg-gray-300 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20"
          />
        </label>
      </Section>

      {/* FOOD HYGIENE RATING */}
      <Section
        title="Food hygiene rating"
        hint="Shows your official Food Standards Agency badge on the website. It updates by itself after each inspection."
      >
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3">
          <span>
            <span className="block font-semibold">Show food hygiene rating</span>
            <span className="text-sm text-ink/60">
              {s.showHygieneRating ? "Visible in the website footer" : "Hidden from the website"}
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className="peer sr-only"
            checked={s.showHygieneRating}
            onChange={(e) =>
              update((d) => {
                d.showHygieneRating = e.target.checked;
                return d;
              })
            }
          />
          <span
            aria-hidden
            className="relative h-7 w-12 shrink-0 rounded-full bg-gray-300 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20"
          />
        </label>
        <label className="mt-4 block">
          <span className="text-sm font-semibold">FSA business ID (optional)</span>
          <input
            className="input mt-1"
            inputMode="numeric"
            placeholder="Found automatically from LE3 5AU"
            value={s.fsaId}
            onChange={(e) =>
              update((d) => {
                d.fsaId = e.target.value.replace(/\D/g, "");
                return d;
              })
            }
          />
          <span className="mt-1 block text-xs text-ink/60">
            Only needed if the wrong shop shows. It's the number at the end of your page link on
            ratings.food.gov.uk/business/…
          </span>
        </label>
      </Section>

      {/* SERVICES */}
      <Section
        title="In-store services"
        hint="Untick 'Show on website' to hide a service without deleting it. Logos are files in public/logos."
        action={
          <button
            className="btn-primary px-4 py-2"
            onClick={() =>
              update((d) => (d.services.push({ id: `svc-${Date.now()}`, name: "", description: "", enabled: true }), d))
            }
          >
            <Plus className="h-4 w-4" /> Add service
          </button>
        }
      >
        <div className="space-y-4">
          {s.services.map((sv, i) => (
            <div key={sv.id} className="rounded-xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  className="input min-w-[12rem] flex-1"
                  placeholder="Service name"
                  value={sv.name}
                  onChange={(e) => setService(i, { name: e.target.value })}
                  aria-label="Service name"
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-ink"
                    checked={sv.enabled}
                    onChange={(e) => setService(i, { enabled: e.target.checked })}
                  />
                  Show on website
                </label>
                <div className="flex">
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-gray-100 disabled:opacity-30"
                    disabled={i === 0}
                    onClick={() => moveService(i, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-gray-100 disabled:opacity-30"
                    disabled={i === s.services.length - 1}
                    onClick={() => moveService(i, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-red-50 hover:text-red-700"
                    onClick={() => confirmDelete("this service") && update((d) => (d.services.splice(i, 1), d))}
                    aria-label="Delete service"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <textarea
                className="input mt-3"
                rows={2}
                placeholder="Short description"
                value={sv.description}
                onChange={(e) => setService(i, { description: e.target.value })}
                aria-label="Description"
              />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input
                  className="input"
                  placeholder="Logo file name, e.g. paypoint.png (optional)"
                  value={sv.logo ?? ""}
                  onChange={(e) => setService(i, { logo: e.target.value.trim() || undefined })}
                  aria-label="Logo file name"
                />
                <select
                  className="input"
                  value={sv.icon ?? ""}
                  onChange={(e) => setService(i, { icon: e.target.value || undefined })}
                  aria-label="Icon if no logo"
                >
                  <option value="">Icon if no logo: default</option>
                  {Object.keys(SERVICE_ICONS).map((k) => (
                    <option key={k} value={k}>
                      Icon: {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* SAVE BAR */}
      <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-b))] z-30 border-t border-gray-200 bg-white lg:bottom-0 lg:left-64">
        <div className="container flex max-w-4xl items-center justify-between gap-4 py-2.5 lg:py-4">
          <span className="text-sm text-ink/70">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
          <button className="btn-primary" onClick={save} disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
