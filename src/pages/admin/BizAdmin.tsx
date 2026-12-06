import { useState } from "react";
import { Globe, LogOut, RefreshCw, Star } from "lucide-react";
import { BUSINESSES, type BizId } from "@/config/businesses";
import BizEditor from "./BizEditor";
import GooglePosts from "./GooglePosts";
import Reviews from "./Reviews";
import { PROFILES } from "./profile";

/** Admin for Western Local / NRP Agro. Business-only admins see just this (for their business). */

export const BIZ_LABEL: Record<string, string> = {
  londis: "Londis Bath Lane",
  western: "Western Local",
  nrp: "NRP Agro Chemicals",
};

export function BizSwitcher({
  value,
  options,
  onChange,
  className = "",
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  className?: string;
}) {
  if (options.length < 2) return null;
  return (
    <label className={`block ${className}`}>
      <span className="sr-only">Business</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white/40 [&>option]:text-ink"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {BIZ_LABEL[o] ?? o}
          </option>
        ))}
      </select>
    </label>
  );
}

type Tab = "website" | "google";

export default function BizAdmin({
  biz,
  email,
  options,
  onSwitch,
}: {
  biz: BizId;
  email: string;
  options: string[];
  onSwitch: (b: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("website");
  const b = BUSINESSES[biz];
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-30 bg-forest pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <span className="flex min-w-0 items-center gap-2.5">
            <img src={`/sites/${biz}/icon.svg`} alt="" className="h-9 w-9 shrink-0 rounded-[10px]" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-base font-extrabold">{b.name}</span>
              <span className="block truncate text-[11px] text-white/60">{email}</span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <BizSwitcher value={biz} options={options} onChange={onSwitch} className="hidden w-48 sm:block" />
            <button
              type="button"
              onClick={() => location.reload()}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <a
              href="/cdn-cgi/access/logout"
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </a>
          </span>
        </div>
        <BizSwitcher value={biz} options={options} onChange={onSwitch} className="px-4 pb-3 sm:hidden" />
        <nav className="mx-auto flex max-w-4xl gap-1 px-4" aria-label="Sections">
          {(
            [
              ["website", "Website", Globe],
              ["google", "Google posts & reviews", Star],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={tab === key ? "page" : undefined}
              className={`flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition ${
                tab === key ? "bg-gray-50 text-forest" : "text-white/75 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-6 md:pt-10">
        {tab === "website" ? (
          <BizEditor biz={biz} />
        ) : (
          <div className="space-y-10 pb-16">
            <GooglePosts profile={PROFILES[biz]} />
            <Reviews profile={PROFILES[biz]} />
          </div>
        )}
      </main>
    </div>
  );
}
