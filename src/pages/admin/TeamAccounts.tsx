import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Save, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { call, fmtDate } from "./api";
import { BIZ_DEAL_NAME, DEAL_BIZ, type DealBiz } from "../../config/deals";

/** Owners only: give store managers their own login. */

type User = { email: string; name: string; role: "manager" | "promotions"; businesses: DealBiz[]; addedBy?: string; addedAt?: string };

const ROLES = {
  promotions: { label: "Deals only", hint: "Store manager: creates deals and posters. Can't see anything else." },
  manager: { label: "Full manager", hint: "Hours, website text, Google profile, reviews and deals for that business." },
} as const;

export default function TeamAccounts() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [owners, setOwners] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    call<{ users: User[]; owners: string[] }>("/users?b=londis")
      .then((r) => {
        setUsers(r.users);
        setOwners(r.owners);
      })
      .catch((e) => setError((e as Error).message));
  }, []);

  if (error) return <div className="card p-6 text-red-800">{error}</div>;
  if (!users)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );

  const edit = (i: number, patch: Partial<User>) => {
    setUsers((u) => u!.map((x, j) => (j === i ? { ...x, ...patch } : x)));
    setDirty(true);
  };
  const save = async () => {
    setSaving(true);
    try {
      const r = await call<{ users: User[] }>("/users?b=londis", { method: "PUT", body: JSON.stringify({ users }) });
      setUsers(r.users);
      setDirty(false);
      toast.success("Saved.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Team logins</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/70">
            Give each store manager their own login. They sign in at friendsfood.co.uk/admin with their email and only see what
            you allow.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary px-5 py-2.5"
          onClick={() => {
            setUsers((u) => [...u!, { email: "", name: "", role: "promotions", businesses: [] }]);
            setDirty(true);
          }}
        >
          <Plus className="h-4 w-4" /> Add person
        </button>
      </div>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-lg">
          <ShieldCheck className="h-5 w-5 text-brand" /> Owners
        </h2>
        <p className="mt-1 text-sm text-ink/65">Full access to every business. Changed by your web developer only.</p>
        <ul className="mt-2 text-sm font-semibold">
          {owners.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </section>

      {users.length === 0 && <div className="card p-8 text-center text-ink/60">No team logins yet.</div>}
      {users.map((u, i) => (
        <section key={i} className="card space-y-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="flex items-center gap-2 text-base font-bold">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand/10 text-brand">
                <UserRound className="h-4 w-4" />
              </span>
              {u.name || u.email || "New person"}
            </h3>
            <button
              type="button"
              className="grid h-9 w-9 place-items-center rounded-lg text-red-700 hover:bg-red-50"
              aria-label="Remove login"
              onClick={() => {
                if (!window.confirm(`Remove the login for ${u.email || "this person"}?\n\nThey can't sign in once you press Save.`)) return;
                setUsers((all) => all!.filter((_, j) => j !== i));
                setDirty(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Name</span>
              <input className="input" value={u.name} maxLength={60} onChange={(e) => edit(i, { name: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Email they sign in with</span>
              <input className="input" type="email" value={u.email} onChange={(e) => edit(i, { email: e.target.value.trim() })} />
            </label>
          </div>
          <div>
            <span className="label">What they can do</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(ROLES) as User["role"][]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => edit(i, { role: r, businesses: r === "manager" ? u.businesses.filter((b) => b !== "londis") : u.businesses })}
                  className={`rounded-xl border-2 p-3 text-left ${u.role === r ? "border-brand bg-brand/5" : "border-gray-200"}`}
                >
                  <span className="font-bold">{ROLES[r].label}</span>
                  <span className="mt-0.5 block text-xs text-ink/60">{ROLES[r].hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Businesses</span>
            <div className="flex flex-wrap gap-2">
              {DEAL_BIZ.map((b) => {
                const off = u.role === "manager" && b === "londis";
                const on = u.businesses.includes(b);
                return (
                  <label key={b} className={`flex items-center gap-2 rounded-xl bg-gray-50 px-3 py-2 text-sm font-semibold ${off ? "opacity-40" : ""}`}>
                    <input
                      type="checkbox"
                      disabled={off}
                      checked={on}
                      onChange={(e) =>
                        edit(i, { businesses: e.target.checked ? [...u.businesses, b] : u.businesses.filter((x) => x !== b) })
                      }
                    />
                    {BIZ_DEAL_NAME[b]}
                  </label>
                );
              })}
            </div>
            {u.role === "manager" && <p className="mt-1 text-xs text-ink/55">Londis can have “Deals only” logins.</p>}
          </div>
          {u.addedAt && (
            <p className="text-xs text-ink/50">
              Added {fmtDate(u.addedAt)}
              {u.addedBy ? ` by ${u.addedBy}` : ""}
            </p>
          )}
        </section>
      ))}

      {dirty && (
        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-auto lg:right-8">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#0B0D0C] px-4 py-3 text-white shadow-2xl">
            <span className="text-sm font-semibold">Unsaved changes</span>
            <button type="button" className="btn-primary px-5 py-2" disabled={saving} onClick={save}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
