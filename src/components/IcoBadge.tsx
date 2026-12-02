import { Lock } from "lucide-react";
import { site } from "@/config/site";

/**
 * "Registered with the ICO" badge. Our own design: the ICO does not allow its logo to be used
 * without permission, so this shows the registration number and links to the public register.
 */
export default function IcoBadge({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const dark = tone === "dark";
  return (
    <a
      href={`https://ico.org.uk/ESDWebPages/Entry/${site.icoNumber}`}
      target="_blank"
      rel="noopener noreferrer"
      title="View our entry on the ICO register of data protection fee payers"
      className={`inline-flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
        dark ? "border-white/20 bg-white/5 hover:bg-white/10" : "border-brand/25 bg-white hover:border-brand"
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
    </a>
  );
}
