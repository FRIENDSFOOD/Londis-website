import { Suspense, useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import TopBar from "./TopBar";
import Header from "./Header";
import Footer from "./Footer";
import WhatsAppButton from "./WhatsAppButton";
import MobileActionBar from "./MobileActionBar";

/** Counts a page view (no cookies; respects Do Not Track / Global Privacy Control). */
function useVisitCounter() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl || nav.webdriver) return;
    const body = JSON.stringify({
      path: pathname,
      ref: first.current ? document.referrer : "",
      q: first.current ? location.search.slice(0, 300) : "",
    });
    first.current = false;
    try {
      if (!nav.sendBeacon?.("/api/hit", new Blob([body], { type: "application/json" })))
        fetch("/api/hit", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true });
    } catch {
      // never break the page for statistics
    }
  }, [pathname]);
}

export default function Layout() {
  useVisitCounter();
  return (
    <div className="flex min-h-screen flex-col pb-16 lg:pb-0">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <TopBar />
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Suspense fallback={<div className="min-h-[60vh]" />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <WhatsAppButton />
      <MobileActionBar />
    </div>
  );
}
