import { describe, expect, it } from "vitest";
import { addDays, isBot, pageOf, sourceOf } from "./visits";

describe("visitor counting", () => {
  it("groups pages and ignores unknown ones", () => {
    expect(pageOf("/careers/")).toBe("/careers");
    expect(pageOf("/?x=1")).toBe("/");
    expect(pageOf("/wp-admin")).toBe("other");
  });
  it("names where visitors came from", () => {
    expect(sourceOf("https://www.google.co.uk/", "friendsfood.co.uk")).toBe("Google");
    expect(sourceOf("https://l.instagram.com/x", "friendsfood.co.uk")).toBe("Instagram");
    expect(sourceOf("https://friendsfood.co.uk/careers", "www.friendsfood.co.uk")).toBe("Direct");
    expect(sourceOf("", "friendsfood.co.uk")).toBe("Direct");
  });
  it("skips bots and does date maths", () => {
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("Mozilla/5.0 (iPhone)")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
