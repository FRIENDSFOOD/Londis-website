import { KeyRound, LogOut, Mail, ShieldCheck } from "lucide-react";

const GOOGLE_SECURITY = "https://myaccount.google.com/security";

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
            You sign in with your Google Workspace account (password plus Google 2-Step Verification — authenticator app
            or passkey). Cloudflare Access checks this before the admin loads, and only approved emails can get in.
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
      <section className="card space-y-3 p-6">
        <h2 className="text-xl">Password, authenticator & passkeys</h2>
        <p className="text-sm text-ink/80">
          These are managed in your Google account. Add an authenticator app or a passkey (for example saved in
          Bitwarden) under 2-Step Verification.
        </p>
        <a href={GOOGLE_SECURITY} target="_blank" rel="noopener noreferrer" className="btn-ghost w-fit px-5 py-2.5">
          Open Google security settings
        </a>
      </section>
      <a href="/cdn-cgi/access/logout" className="btn-primary w-fit">
        <LogOut className="h-4 w-4" /> Sign out on this device
      </a>
    </div>
  );
}
