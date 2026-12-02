import { Lock } from "lucide-react";
import { site } from "@/config/site";

/**
 * "Registered with the ICO" badge with the registration number. Our own design: the ICO does not
 * allow its logo to be used without its permission.
 */
export default function IcoBadge({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const dark = tone === "dark";
  return (
    <div
      className={`inline-flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left ${
        dark ? "border-white/20 bg-white/5" : "border-brand/25 bg-white"
      }`}
    >
      <span
        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${dark ? "bg-white/10 text-brand-bright" : "bg-brand-light text-brand"}`}
      >
        <Lock className="h-4 w-4" />
      </span>
      <span className="leading-tight">
        <span className={`block text-xs font-semibold ${dark ? "text-white" : "text-ink"}`}>
          Registered with the ICO
        </span>
        <span className={`block text-[11px] ${dark ? "text-white/70" : "text-ink/60"}`}>
          Data protection reg. {site.icoNumber}
        </span>
      </span>
    </div>
  );
}
