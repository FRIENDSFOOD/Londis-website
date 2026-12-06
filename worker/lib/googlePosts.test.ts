import { describe, expect, it } from "vitest";
import { buildLocalPost, sniffImage, toAdminPosts } from "./google";

const T = "2026-12-06";

describe("Google post builder", () => {
  it("builds a plain update", () => {
    expect(buildLocalPost({ summary: "  New in store  " }, T)).toEqual({
      languageCode: "en-GB",
      summary: "New in store",
      topicType: "STANDARD",
    });
  });

  it("rejects empty, too long and phone-number text", () => {
    expect(() => buildLocalPost({ summary: " " }, T)).toThrow(/Write some text/);
    expect(() => buildLocalPost({ summary: "x".repeat(1501) }, T)).toThrow(/too long/);
    expect(() => buildLocalPost({ summary: "Call 0116 319 4464" }, T)).toThrow(/phone/);
  });

  it("adds buttons, needing an https link except Call", () => {
    expect(buildLocalPost({ summary: "a", button: "CALL" }, T).callToAction).toEqual({ actionType: "CALL" });
    expect(buildLocalPost({ summary: "a", button: "ORDER", url: "https://friendsfood.co.uk/" }, T).callToAction).toEqual({
      actionType: "ORDER",
      url: "https://friendsfood.co.uk/",
    });
    expect(() => buildLocalPost({ summary: "a", button: "ORDER", url: "javascript:alert(1)" }, T)).toThrow(/https/);
    expect(buildLocalPost({ summary: "a", button: "HACK" }, T).callToAction).toBeUndefined();
  });

  it("builds an offer with dates, coupon and terms", () => {
    const p = buildLocalPost(
      { kind: "OFFER", summary: "Deals", title: "Weekly deals", start: "2026-12-07", end: "2026-12-13", terms: "While stocks last" },
      T,
    );
    expect(p.topicType).toBe("OFFER");
    expect(p.event).toEqual({
      title: "Weekly deals",
      schedule: { startDate: { year: 2026, month: 12, day: 7 }, endDate: { year: 2026, month: 12, day: 13 } },
    });
    expect(p.offer).toEqual({ termsConditions: "While stocks last" });
  });

  it("checks offer and event dates and titles", () => {
    const base = { kind: "EVENT", summary: "x", title: "Tasting", start: "2026-12-10", end: "2026-12-10" };
    expect(() => buildLocalPost({ ...base, title: "" }, T)).toThrow(/title/);
    expect(() => buildLocalPost({ ...base, end: "2026-12-09" }, T)).toThrow(/before/);
    expect(() => buildLocalPost({ ...base, start: "2026-12-01", end: "2026-12-02" }, T)).toThrow(/passed/);
    expect(() => buildLocalPost({ ...base, start: "10/12/2026" }, T)).toThrow(/date/);
  });

  it("attaches a photo", () => {
    const p = buildLocalPost({ summary: "a", imageUrl: "https://friendsfood.co.uk/api/post-image?id=x" }, T);
    expect(p.media).toEqual([{ mediaFormat: "PHOTO", sourceUrl: "https://friendsfood.co.uk/api/post-image?id=x" }]);
  });
});

describe("Google posts for the admin", () => {
  it("maps Google's fields", () => {
    expect(
      toAdminPosts([
        {
          name: "accounts/1/locations/2/localPosts/3",
          summary: "Hi",
          topicType: "OFFER",
          state: "LIVE",
          event: { title: "T", schedule: { startDate: { year: 2026, month: 1, day: 2 }, endDate: { year: 2026, month: 1, day: 9 } } },
          media: [{ googleUrl: "https://lh3.googleusercontent.com/x" }],
        },
      ])[0],
    ).toMatchObject({ kind: "OFFER", state: "LIVE", title: "T", start: "2026-01-02", end: "2026-01-09", image: "https://lh3.googleusercontent.com/x" });
  });

  it("recognises real JPEG and PNG files only", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});
