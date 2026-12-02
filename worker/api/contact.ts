import { formatContactEmail, validateContact } from "../lib/contact";
import { json, type Handler } from "../lib/env";

const MAX_BODY = 16 * 1024;
const STORE_NAME = "Londis - Bath Lane";

/** Public: emails a contact or job-application form to the shop inbox. */
export const onRequestPost: Handler = async ({ request, env }) => {
  if (!env.EMAIL || !env.CONTACT_TO || !env.CONTACT_FROM) return json({ error: "Email is not set up" }, 503);

  // Only the website itself may post here
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Forbidden" }, 403);
  if (!(request.headers.get("content-type") || "").includes("application/json"))
    return json({ error: "Expected JSON" }, 415);

  if (env.CONTACT_LIMIT) {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const { success } = await env.CONTACT_LIMIT.limit({ key: `contact:${ip}` });
    if (!success) return json({ error: "Too many messages. Please try again in a minute." }, 429);
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: "Too large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const result = validateContact(body);
  // Pretend success to bots that fill the hidden field
  if (!result.ok) return result.spam ? json({ ok: true }) : json({ error: result.error }, 422);

  const { subject, text, html } = formatContactEmail(result.value, STORE_NAME);
  try {
    await env.EMAIL.send({
      from: { name: STORE_NAME, email: env.CONTACT_FROM },
      to: env.CONTACT_TO,
      replyTo: { name: result.value.fields.name, email: result.value.fields.email },
      subject,
      text,
      html,
    });
  } catch (e) {
    console.error("contact email failed", e);
    return json({ error: "Could not send email" }, 502);
  }
  return json({ ok: true });
};
