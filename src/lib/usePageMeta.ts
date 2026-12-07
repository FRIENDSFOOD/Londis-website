import { useEffect } from "react";

export const DEFAULT_TITLE = "Londis Bath Lane, Leicester | Convenience Store & Off Licence, Open 7 Days";

/** Sets the browser tab title (and description) for each page. */
export function usePageMeta(title?: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Londis Bath Lane, Leicester` : DEFAULT_TITLE;
    // One address per page for Google (no www, no query strings).
    const canonical = document.querySelector('link[rel="canonical"]');
    canonical?.setAttribute("href", `https://friendsfood.co.uk${location.pathname.replace(/\/+$/, "") || "/"}`);
    const meta = document.querySelector('meta[name="description"]');
    const prev = meta?.getAttribute("content");
    if (meta && description) meta.setAttribute("content", description);
    return () => {
      if (meta && prev) meta.setAttribute("content", prev);
    };
  }, [title, description]);
}
