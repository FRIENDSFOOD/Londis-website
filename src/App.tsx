import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import Home from "@/pages/Home";
import Careers from "@/pages/Careers";
import Contact from "@/pages/Contact";
import Privacy from "@/pages/Privacy";
import NotFound from "@/pages/NotFound";
import ErrorBoundary from "@/components/ErrorBoundary";

// The admin editor only downloads when someone opens /admin
const Admin = lazy(() => import("@/pages/Admin"));

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      // wait for the page to render, then jump to the section
      const t = setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({ behavior: "smooth" });
      }, 50);
      return () => clearTimeout(t);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

const LEGACY: [string, string][] = [
  ["/index.html", "/"],
  ["/home", "/"],
  ["/about", "/#about"],
  ["/about-us", "/#about"],
  ["/products", "/#products"],
  ["/shop", "/#products"],
  ["/services", "/#services"],
  ["/delivery", "/#delivery"],
  ["/hours", "/#about"],
  ["/opening-hours", "/#about"],
  ["/jobs", "/careers"],
  ["/vacancies", "/careers"],
  ["/career", "/careers"],
  ["/contact-us", "/contact"],
  ["/privacy-policy", "/privacy"],
  ["/cookies", "/privacy#cookies"],
  ["/cookie-policy", "/privacy#cookies"],
  ["/admin/*", "/admin"],
];

export default function App() {
  return (
    <>
      <ScrollManager />
      <Toaster position="top-center" richColors />
      <ErrorBoundary>
        <Routes>
          <Route
            path="/admin"
            element={
              <Suspense fallback={<div className="grid min-h-screen place-items-center text-ink/70">Loading…</div>}>
                <Admin />
              </Suspense>
            }
          />
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<Privacy />} />
            {/* Old or guessed addresses (previous website, bookmarks, home-screen icons) */}
            {LEGACY.map(([from, to]) => (
              <Route key={from} path={from} element={<Navigate to={to} replace />} />
            ))}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </>
  );
}
