import { describe, expect, it, vi } from "vitest";
import { formatContactEmail, validateContact } from "./contact";
import { onRequestPost } from "../api/contact";
import type { Env } from "./env";

const good = {
  formType: "Website enquiry",
  name: "Ann",
  email: "ann@example.com",
  message: "Hello there",
  website: "",
};

describe("validateContact", () => {
  it("accepts a normal enquiry and drops unknown fields", () => {
    const r = validateContact({ ...good, evil: "x" });
    expect(r.ok && r.value.fields).toEqual({ name: "Ann", email: "ann@example.com", message: "Hello there" });
  });
  it("flags the honeypot as spam", () => {
    const r = validateContact({ ...good, website: "http://spam" });
    expect(!r.ok && r.spam).toBe(true);
  });
  it("rejects bad email, unknown form, missing message, long text", () => {
    expect(validateContact({ ...good, email: "nope" }).ok).toBe(false);
    expect(validateContact({ ...good, formType: "Other" }).ok).toBe(false);
    expect(validateContact({ ...good, message: "" }).ok).toBe(false);
    expect(validateContact({ ...good, name: "x".repeat(101) }).ok).toBe(false);
    expect(validateContact({ ...good, name: 5 }).ok).toBe(false);
  });
  it("strips line breaks from single-line fields (no header injection)", () => {
    const r = validateContact({ ...good, name: "Ann\r\nBcc: x@y.z" });
    expect(r.ok && r.value.fields.name).toBe("Ann  Bcc: x@y.z");
  });
  it("escapes HTML in the email", () => {
    const r = validateContact({ ...good, message: "<script>x</script>" });
    if (!r.ok) throw new Error();
    const e = formatContactEmail(r.value, "Londis - Bath Lane");
    expect(e.html).not.toContain("<script>");
    expect(e.subject).toBe("Website enquiry from Ann – Londis - Bath Lane");
  });
});

describe("POST /api/contact", () => {
  const send = vi.fn(async () => ({ messageId: "1" }));
  const env = {
    EMAIL: { send },
    CONTACT_TO: "info@friendsfood.co.uk",
    CONTACT_FROM: "website@friendsfood.co.uk",
    CONTACT_LIMIT: { limit: async () => ({ success: true }) },
  } as unknown as Env;
  const req = (body: unknown, origin = "https://friendsfood.co.uk") =>
    new Request("https://friendsfood.co.uk/api/contact", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(body),
    });

  it("sends from Londis - Bath Lane with reply-to the customer", async () => {
    const res = await onRequestPost({ request: req(good), env });
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        from: { name: "Londis - Bath Lane", email: "website@friendsfood.co.uk" },
        to: "info@friendsfood.co.uk",
        replyTo: { name: "Ann", email: "ann@example.com" },
      }),
    );
  });
  it("blocks other websites", async () => {
    expect((await onRequestPost({ request: req(good, "https://evil.example"), env })).status).toBe(403);
  });
  it("rate limits", async () => {
    const limited = { ...env, CONTACT_LIMIT: { limit: async () => ({ success: false }) } } as unknown as Env;
    expect((await onRequestPost({ request: req(good), env: limited })).status).toBe(429);
  });
  it("silently drops honeypot spam", async () => {
    send.mockClear();
    const res = await onRequestPost({ request: req({ ...good, website: "x" }), env });
    expect(res.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });
});
