import React from "react";
import ReactDOM from "react-dom/client";
import BizSite from "./BizSite";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "@fontsource/poppins/latin-800.css";
import "./sites.css";
import "./nrp.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BizSite id="nrp" />
  </React.StrictMode>,
);
