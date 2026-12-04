import { usePageMeta } from "@/lib/usePageMeta";
import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

export default function NotFound() {
  usePageMeta("Page not found");
  const { pathname } = useLocation();
  useEffect(() => {
    // Tell the server which address was missing, so broken links can be fixed (no personal data).
    try {
      navigator.sendBeacon?.(
        "/api/not-found",
        JSON.stringify({ path: pathname.slice(0, 200), ref: document.referrer.slice(0, 200) }),
      );
    } catch {
      // ignore
    }
  }, [pathname]);
  return (
    <section className="section">
      <div className="container text-center">
        <p className="font-display text-7xl font-extrabold text-brand">404</p>
        <h1 className="mt-4 text-3xl">This aisle doesn't exist</h1>
        <p className="mt-3 text-ink/70">The page you're looking for couldn't be found.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">
            Back to home
          </Link>
          <Link to="/contact" className="btn-ghost">
            Contact us
          </Link>
        </div>
      </div>
    </section>
  );
}
