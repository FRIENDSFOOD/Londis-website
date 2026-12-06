import React from "react";
import ReactDOM from "react-dom/client";
import WesternSite from "./WesternSite";
import "@fontsource/plus-jakarta-sans/latin-400.css";
import "@fontsource/plus-jakarta-sans/latin-500.css";
import "@fontsource/plus-jakarta-sans/latin-600.css";
import "@fontsource/plus-jakarta-sans/latin-700.css";
import "@fontsource/plus-jakarta-sans/latin-800.css";
import "./sites.css";
import "./western.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <WesternSite />
  </React.StrictMode>,
);
