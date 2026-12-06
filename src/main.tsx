import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App";
import { SettingsProvider } from "./lib/settings";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
import "@fontsource/caveat/latin-600.css";
import "./index.css";

// This site uses no service worker. Remove any left behind by an older app on this domain
// (they can break the admin login redirect).
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => regs.forEach((r) => r.unregister()))
    .catch(() => {});
}

// Western Local / NRP Agro addresses: any page that isn't theirs goes back to their home page
if (/^(western|nrp)\./.test(location.hostname)) location.replace("/");

// VITE_HASH_ROUTER=1 is used for static previews that cannot rewrite URLs
const Router = import.meta.env.VITE_HASH_ROUTER ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </Router>
  </React.StrictMode>,
);
