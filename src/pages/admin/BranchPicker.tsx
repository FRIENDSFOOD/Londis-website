import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown, MapPin, X } from "lucide-react";

/** The businesses in this admin, and a picker to switch between them. */
export const BRANCHES: Record<string, { name: string; place: string; icon: string }> = {
  londis: { name: "Londis", place: "Bath Lane, Leicester", icon: "/icon-192.png" },
  western: { name: "Western Local", place: "Western Road, Leicester", icon: "/sites/western/icon-192.png" },
  nrp: { name: "NRP Agro Chemicals", place: "Sannasi Paranthan, Sri Lanka", icon: "/sites/nrp/icon-192.png" },
};

export default function BranchPicker({
  value,
  options,
  onChange,
  variant,
}: {
  value: string;
  options: string[];
  onChange: (b: string) => void;
  /** sidebar = full card, collapsed = icon only, header = compact for the phone top bar */
  variant: "sidebar" | "collapsed" | "header";
}) {
  const [open, setOpen] = useState(false);
  const cur = BRANCHES[value] ?? BRANCHES.londis;
  const many = options.length > 1;

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [open]);

  const trigger =
    variant === "header" ? (
      <button
        type="button"
        disabled={!many}
        onClick={() => setOpen(true)}
        className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-2 text-left active:bg-white/10"
        aria-haspopup="dialog"
        aria-label={many ? `Business: ${cur.name}. Change business` : cur.name}
      >
        <img src={cur.icon} alt="" className="h-9 w-9 shrink-0 rounded-[10px] bg-white ring-1 ring-white/20" />
        <span className="min-w-0 leading-tight">
          <span className="flex items-center gap-1 truncate text-[17px] font-extrabold tracking-tight">
            {cur.name}
            {many && <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-70" />}
          </span>
          <span className="block truncate text-[11px] font-medium text-white/60">{cur.place}</span>
        </span>
      </button>
    ) : variant === "collapsed" ? (
      <button
        type="button"
        disabled={!many}
        onClick={() => setOpen(true)}
        title={cur.name}
        aria-label={many ? `Business: ${cur.name}. Change business` : cur.name}
        className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15 hover:bg-white/15"
      >
        <img src={cur.icon} alt="" className="h-9 w-9 rounded-[10px] bg-white" />
      </button>
    ) : (
      <button
        type="button"
        disabled={!many}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="group flex w-full items-center gap-3 rounded-2xl bg-white/[0.08] p-2.5 text-left ring-1 ring-white/10 transition enabled:hover:bg-white/[0.14]"
      >
        <img src={cur.icon} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white shadow" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">Business</span>
          <span className="block truncate font-bold">{cur.name}</span>
          <span className="block truncate text-xs text-white/55">{cur.place}</span>
        </span>
        {many && <ChevronsUpDown className="h-4 w-4 shrink-0 text-white/60 group-hover:text-white" />}
      </button>
    );

  return (
    <>
      {trigger}
      {open &&
        createPortal(
          <div
            className="admin-ui fixed inset-0 z-[60] flex items-end justify-center lg:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="Choose a business"
          >
            <button
              type="button"
              aria-label="Close"
              className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
              onClick={() => setOpen(false)}
            />
            <div className="relative w-full max-w-md rounded-t-[28px] bg-white pb-[max(1rem,env(safe-area-inset-bottom))] text-ink shadow-2xl lg:rounded-[28px] lg:pb-3">
              <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-gray-300 lg:hidden" />
              <div className="flex items-center justify-between px-5 pb-2 pt-3">
                <h2 className="text-lg font-extrabold tracking-tight">Choose a business</h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-gray-100 text-ink/70"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ul className="space-y-1.5 px-3 pb-2">
                {options.map((o) => {
                  const b = BRANCHES[o];
                  const on = o === value;
                  return (
                    <li key={o}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          if (!on) onChange(o);
                        }}
                        aria-current={on ? "true" : undefined}
                        className={`flex w-full items-center gap-3.5 rounded-2xl p-3 text-left transition ${on ? "bg-brand-light ring-2 ring-brand" : "hover:bg-gray-50 active:bg-gray-100"}`}
                      >
                        <img
                          src={b.icon}
                          alt=""
                          className="h-12 w-12 shrink-0 rounded-[14px] shadow-sm ring-1 ring-black/5"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{b.name}</span>
                          <span className="flex items-center gap-1 truncate text-sm text-ink/60">
                            <MapPin className="h-3.5 w-3.5 shrink-0" /> {b.place}
                          </span>
                        </span>
                        <span
                          className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-white" : "border-2 border-gray-200"}`}
                        >
                          {on && <Check className="h-4 w-4" strokeWidth={3} />}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
