import { site } from "@/config/site";

/** Name shown at the top of WhatsApp messages and on emails sent from the website. */
export const FORM_SENDER = "Londis - Bath Lane";

export type SubmitResult = { emailed: boolean };

/**
 * Sends a website form two ways at once:
 *  1. Emails it to the shop inbox through /api/contact (Cloudflare Email Service).
 *  2. Opens WhatsApp with the same message pre-filled, so the customer can send it there too.
 * WhatsApp opens immediately (inside the click), so browsers don't block the new tab.
 */
export async function submitForm(title: string, data: Record<string, string>, honeypot = ""): Promise<SubmitResult> {
  const email = fetch(`${import.meta.env.BASE_URL}api/contact`, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ formType: title, ...data, website: honeypot }),
  })
    .then((r) => r.ok)
    .catch(() => false);

  openWhatsApp(title, data);
  return { emailed: await email };
}

function openWhatsApp(title: string, data: Record<string, string>) {
  const lines = [
    `*${title}* (from ${FORM_SENDER})`,
    ...Object.entries(data)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => `${label(k)}: ${v.trim()}`),
  ];
  const url = `${site.whatsappHref}?text=${encodeURIComponent(lines.join("\n"))}`;
  window.open(url, "_blank", "noopener,noreferrer") || (window.location.href = url);
}

const label = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);

/** Hidden "website" field: people never fill it, spam bots usually do. */
export const honeypotValue = (form: HTMLFormElement) => String(new FormData(form).get("website") ?? "");

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isUkPhone = (v: string) => /^(\+44\s?|0)[\d\s]{9,13}$/.test(v.trim());
