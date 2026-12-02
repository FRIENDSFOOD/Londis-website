import { KeyRound, LogOut, Mail, ShieldCheck } from "lucide-react";

/** Admin: how sign-in works and how to sign out. */
export default function Security({ email }: { email: string }) {
  return (
    <div className="space-y-8 pb-16">
      <div>
        <h1 className="text-3xl">Login & security</h1>
        <p className="mt-1 text-sm text-ink/70">Signed in as {email}</p>
      </div>
      <section className="card space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-xl">
          <ShieldCheck className="h-5 w-5 text-brand" /> How the admin is protected
        </h2>
        <ul className="space-y-3 text-sm text-ink/80">
          <li className="flex gap-3">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            Sign-in is handled by Cloudflare Access before this page loads. Only approved email addresses can get in.
          </li>
          <li className="flex gap-3">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            Every change is checked again by the website itself, so a forged login is refused even if it gets past the
            first check.
          </li>
          <li className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
            Sessions last 24 hours. Candidate CVs can only be downloaded while signed in.
          </li>
        </ul>
      </section>
      <a href="/cdn-cgi/access/logout" className="btn-primary w-fit">
        <LogOut className="h-4 w-4" /> Sign out on this device
      </a>
    </div>
  );
}
