import { describe, expect, it } from "vitest";
import { BUSINESSES, bizForHost, bizOpenStatus, telHref, validateBizSettings, waHref } from "../../src/config/businesses";
import worker from "../index";
import { bizJsonLd } from "./bizSite";

const kv = () => {
  const store = new Map<string, string>();
  return {
    get: async (k: string, t?: string) => (store.has(k) ? (t === "json" ? JSON.parse(store.get(k)!) : store.get(k)) : null),
    put: async (k: string, v: string) => void store.set(k, v),
    delete: async (k: string) => void store.delete(k),
  };
};
const env = () =>
  ({
    SETTINGS: kv(),
    ASSETS: {
      fetch: async (r: Request) =>
        new URL(r.url).pathname === "/sites/nrp/"
          ? new Response('<html><head><script type="application/ld+json">{}</script></head><body>NRP</body></html>', {
              headers: { "content-type": "text/html" },
            })
          : new Response("londis", { headers: { "content-type": "text/html" } }),
    },
  }) as never;
const get = (url: string) => (worker as { fetch: (r: Request, e: unknown) => Promise<Response> }).fetch(new Request(url), env());

describe("businesses", () => {
  it("picks the business from the web address", () => {
    expect(bizForHost("western.friendsfood.co.uk")).toBe("western");
    expect(bizForHost("NRP.friendsfood.co.uk")).toBe("nrp");
    expect(bizForHost("friendsfood.co.uk")).toBeNull();
  });

  it("knows NRP's lunch break and Sri Lankan time", () => {
    const h = BUSINESSES.nrp.defaults.hours;
    // Monday 13:00 in Colombo (UTC+5:30) = 07:30 UTC
    expect(bizOpenStatus(h, "Asia/Colombo", new Date("2026-12-07T07:30:00Z"))).toEqual({
      open: false,
      next: { day: "today", time: "14:30" },
    });
    expect(bizOpenStatus(h, "Asia/Colombo", new Date("2026-12-07T04:00:00Z"))).toEqual({ open: true, until: "12:30" });
    // Sunday 12:00 Colombo → closed until Monday
    expect(bizOpenStatus(h, "Asia/Colombo", new Date("2026-12-06T06:30:00Z")).next).toEqual({ day: "tomorrow", time: "08:00" });
  });

  it("uses holiday hours on the day", () => {
    const h = BUSINESSES.western.defaults.hours;
    // Christmas Day 2026 is a Friday; 12:00 London
    const xmas = new Date("2026-12-25T12:00:00Z");
    expect(bizOpenStatus(h, "Europe/London", xmas).open).toBe(true);
    const st = bizOpenStatus(h, "Europe/London", xmas, [{ name: "Christmas Day", date: "2026-12-25", closed: true }]);
    expect(st).toMatchObject({ open: false, holiday: "Christmas Day", next: { day: "tomorrow", time: "07:00" } });
    const short = bizOpenStatus(h, "Europe/London", xmas, [{ name: "Christmas Day", date: "2026-12-25", open: "10:00", close: "14:00" }]);
    expect(short).toMatchObject({ open: true, until: "14:00" });
  });

  it("keeps Western Local's services, Relay included", () => {
    const ok = validateBizSettings(BUSINESSES.western.defaults);
    expect(ok.ok && ok.value.services.map((x) => x.name)).toContain("Relay");
    expect(ok.ok && ok.value.fsaId).toBe("1708056");
    expect(BUSINESSES.western.address.lines[0]).toBe("12 Western Road");
  });

  it("checks saved settings", () => {
    const ok = validateBizSettings(BUSINESSES.western.defaults);
    expect(ok.ok).toBe(true);
    const bad = { ...BUSINESSES.nrp.defaults, hours: BUSINESSES.nrp.defaults.hours.map((d, i) => (i ? d : { ...d, periods: [{ open: "12:00", close: "09:00" }] })) };
    expect(validateBizSettings(bad)).toMatchObject({ ok: false });
    const overlap = { ...BUSINESSES.nrp.defaults, hours: BUSINESSES.nrp.defaults.hours.map((d, i) => (i ? d : { ...d, periods: [{ open: "08:00", close: "13:00" }, { open: "12:00", close: "18:00" }] })) };
    expect(validateBizSettings(overlap)).toMatchObject({ ok: false, error: expect.stringContaining("overlap") });
    expect(validateBizSettings({ ...BUSINESSES.nrp.defaults, email: "nope" })).toMatchObject({ ok: false });
  });

  it("builds phone and WhatsApp links for both countries", () => {
    expect(telHref("0116 226 1273", "GB")).toBe("tel:+441162261273");
    expect(telHref("077 567 0566", "LK")).toBe("tel:+94775670566");
    expect(waHref("+94 77 567 0566", "LK")).toBe("https://wa.me/94775670566");
  });

  it("serves the right site and keeps Londis data off the other addresses", async () => {
    const home = await get("https://nrp.friendsfood.co.uk/");
    const html = await home.text();
    expect(html).toContain("NRP");
    const ld = JSON.stringify(bizJsonLd("nrp", BUSINESSES.nrp.defaults, "https://nrp.friendsfood.co.uk"));
    expect(ld).toContain('"name":"NRP Agro Chemicals"');
    expect(ld).toContain('"closes":"12:30"');
    expect(ld).toContain('"telephone":"+94 77 567 0566"');
    expect(home.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect((await get("https://nrp.friendsfood.co.uk/api/settings")).status).toBe(404);
    expect((await get("https://nrp.friendsfood.co.uk/api/admin/settings")).status).toBe(404);
    expect((await get("https://nrp.friendsfood.co.uk/api/biz-settings?b=nrp")).status).toBe(200);
    const admin = await get("https://nrp.friendsfood.co.uk/admin");
    expect(admin.headers.get("location")).toBe("https://friendsfood.co.uk/admin?b=nrp");
    expect(await (await get("https://nrp.friendsfood.co.uk/robots.txt")).text()).toContain("nrp.friendsfood.co.uk/sitemap.xml");
    expect(await (await get("https://friendsfood.co.uk/")).text()).toBe("londis");
  });
});

import { applyContent, defaultContent, mergeBiz as mergeBiz2, validateBizSettings as vbs } from "../../src/config/businesses";

describe("website content (admin-editable)", () => {
  const base = () => ({ ...mergeBiz2("nrp", null) });

  it("defaults round-trip through validation", () => {
    const r = vbs(base());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.content?.features.length).toBe(4);
  });

  it("applies edited text, address and hides the safety note", () => {
    const s = base();
    s.content!.tagline = { en: "New tagline", ta: "புதிய" };
    s.content!.address = { lines: ["Main Street"], postcode: "43000" };
    s.content!.showSafety = false;
    const r = vbs(s);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const b = applyContent("nrp", r.value.content);
    expect(b.tagline.en).toBe("New tagline");
    expect(b.tagline.ta).toBe("புதிய");
    expect(b.tagline.si).toBe(defaultContent("nrp").tagline.si);
    expect(b.address.lines).toEqual(["Main Street"]);
    expect(b.address.countryCode).toBe("LK");
    expect(b.safety).toBeUndefined();
  });

  it("rejects non-https social links and odd hero ids", () => {
    const s = base();
    s.content!.socials = [{ label: "Facebook", url: "javascript:alert(1)" }];
    expect(vbs(s).ok).toBe(false);
    const t = base();
    t.content!.heroImage = "../../etc";
    expect(vbs(t).ok).toBe(false);
  });

  it("needs English for the tagline and caps the Google description", () => {
    const s = base();
    s.content!.tagline = { en: "" };
    expect(vbs(s).ok).toBe(false);
    const t = base();
    t.content!.googleDescription = "x".repeat(900);
    const r = vbs(t);
    expect(r.ok && r.value.content?.googleDescription.length).toBe(750);
  });

  it("old saved settings without content still load", () => {
    const m = mergeBiz2("western", { phone: "0116 000 0000" } as never);
    expect(m.content?.address.lines[0]).toBe("12 Western Road");
  });
});
