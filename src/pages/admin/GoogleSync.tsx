import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2, Loader2, MapPin, RefreshCw, TriangleAlert, Unplug } from "lucide-react";
import { ADMIN_API, call } from "./api";

/** Admin card: connect Google Business Profile so saved hours also update on Google Search & Maps. */

type Location = { name: string; title: string; address?: string };
type SyncResult = { ok: boolean; at: string; error?: string; by?: string };
type Status = {
  configured: boolean;
  connected: boolean;
  connectedBy: string | null;
  location: Location | null;
  choices: Location[];
  lookupError?: string | null;
  lastSync: SyncResult | null;
};

const MESSAGES: Record<string, [string, "success" | "error"]> = {
  connected: ["Google Business Profile connected.", "success"],
  choose: ["Connected — choose which profile to update.", "success"],
  "no-locations": ["Connected, but no Business Profile was found for that Google account.", "error"],
  "no-refresh": ["Google didn't grant ongoing access. Please try Connect again.", "error"],
  cancelled: ["Google connection was cancelled.", "error"],
  expired: ["That sign-in link expired. Please try again.", "error"],
  error: ["Google sign-in failed. Please try again.", "error"],
  "not-configured": ["Google sync isn't set up on the website yet.", "error"],
};

export function useGoogleStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const load = useCallback(() => {
    call<Status>("/google/status")
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);
  useEffect(load, [load]);
  return { status, reload: load };
}

export default function GoogleSync({ status, reload }: { status: Status | null; reload: () => void }) {
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);

  // Message after returning from Google
  useEffect(() => {
    const g = params.get("google");
    if (!g) return;
    const m = MESSAGES[g];
    if (m) (m[1] === "success" ? toast.success : toast.error)(m[0]);
    params.delete("google");
    setParams(params, { replace: true });
    reload();
  }, [params, setParams, reload]);

  if (!status) return null;

  const sync = async () => {
    setBusy(true);
    try {
      await call("/google/sync", { method: "POST", body: "{}" });
      toast.success("Hours sent to Google.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const choose = async (name: string) => {
    setBusy(true);
    try {
      await call("/google/location", { method: "POST", body: JSON.stringify({ name }) });
      toast.success("Profile selected — hours sent to Google.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const searchAgain = async () => {
    setBusy(true);
    try {
      const r = await call<{ found: number; error: string | null; sync: SyncResult | null }>("/google/refresh", {
        method: "POST",
        body: "{}",
      });
      if (r.sync?.ok) toast.success("Shop found — your hours and seasonal hours were sent to Google.");
      else if (r.sync && !r.sync.ok) toast.error(`Shop found, but Google refused the hours: ${r.sync.error}`);
      else if (r.found > 1) toast.success("Found several profiles — choose your shop.");
      else toast.error(r.error || "Still no Business Profile found.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const disconnect = async () => {
    if (!window.confirm("Disconnect Google Business Profile? Hours will no longer update on Google automatically."))
      return;
    setBusy(true);
    try {
      await call("/google/disconnect", { method: "POST", body: "{}" });
      toast.success("Disconnected from Google.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      reload();
    }
  };

  const last = status.lastSync;

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-4 p-5 md:p-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#E8F0FE] text-[#1A73E8]">
          <MapPin className="h-5 w-5" />
        </span>
        <div className="min-w-[12rem] flex-1">
          <h2 className="text-lg">Google Search & Maps</h2>
          <p className="text-sm text-ink/70">
            {!status.configured
              ? "Not set up yet."
              : !status.connected
                ? "Connect once, and every time you save, your hours also update on your Google Business Profile."
                : status.location
                  ? `Updating ${status.location.title}${status.location.address ? ` · ${status.location.address}` : ""}`
                  : "Choose which Business Profile to update."}
          </p>
        </div>
        {status.configured && !status.connected && (
          <a href={`${ADMIN_API}/google/connect`} className="btn-primary w-full px-5 py-2.5 sm:w-auto">
            Connect Google
          </a>
        )}
        {status.connected && status.location && (
          <div className="flex w-full gap-2 sm:w-auto">
            <button type="button" onClick={sync} disabled={busy} className="btn-ghost flex-1 px-4 py-2 sm:flex-none">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Sync now
            </button>
            <button
              type="button"
              onClick={disconnect}
              disabled={busy}
              className="grid h-10 w-10 place-items-center rounded-full border border-gray-200 text-ink/60 hover:bg-gray-50"
              aria-label="Disconnect Google"
              title="Disconnect"
            >
              <Unplug className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {status.connected && !status.location && (
        <div className="space-y-2 border-t bg-gray-50 p-5">
          {status.choices.length === 0 ? (
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2 text-red-800">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  <strong className="block">Your shop's Google profile wasn't found yet.</strong>
                  {status.lookupError || "No Business Profile found for that Google account."}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={searchAgain} disabled={busy} className="btn-primary px-4 py-2 text-sm">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Search again
                </button>
                <button type="button" onClick={disconnect} disabled={busy} className="btn-ghost px-4 py-2 text-sm">
                  Use another Google account
                </button>
              </div>
            </div>
          ) : (
            status.choices.map((c) => (
              <button
                key={c.name}
                type="button"
                disabled={busy}
                onClick={() => choose(c.name)}
                className="flex w-full items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-left text-sm hover:border-brand"
              >
                <span>
                  <span className="block font-semibold">{c.title}</span>
                  <span className="text-xs text-ink/60">{c.address}</span>
                </span>
                <span className="text-xs font-semibold text-brand">Use this</span>
              </button>
            ))
          )}
        </div>
      )}

      {status.connected && status.location && last && (
        <div
          className={`flex items-start gap-2 border-t px-5 py-3 text-xs md:px-6 ${last.ok ? "bg-brand-light/60 text-brand-dark" : "bg-red-50 text-red-800"}`}
        >
          {last.ok ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>
            {last.ok ? "Last sent to Google" : "Last sync failed"} {new Date(last.at).toLocaleString("en-GB")}
            {!last.ok && last.error ? ` — ${last.error}` : ""}. Google may take a little while to show changes.
          </span>
        </div>
      )}
    </section>
  );
}
