import { describe, expect, it } from "vitest";
import { captionFor, newPost, trackedLink, validatePost } from "../../src/config/marketing";

const post = (o = {}) => ({ ...newPost("western"), text: "🔥 Mega deal on juice!", hashtags: "WesternLocal #Leicester", image: "abcdef123456", ...o });

describe("marketing posts", () => {
  it("builds a tracked link per platform", () => {
    const p = post({ id: "abc123def456", dealId: "deal1abcd" });
    expect(trackedLink(p, "facebook")).toBe("https://western.friendsfood.co.uk/?p=abc123def456&src=fb#offers");
    expect(trackedLink({ ...p, biz: "londis", dealId: "" }, "google")).toBe("https://friendsfood.co.uk/?p=abc123def456&src=g");
  });
  it("writes each platform's caption", () => {
    const p = post({ id: "abc123def456" });
    expect(captionFor(p, "facebook")).toContain("src=fb");
    expect(captionFor(p, "facebook")).toContain("#WesternLocal #Leicester");
    expect(captionFor(p, "instagram")).toContain("Link in our bio.");
    expect(captionFor(p, "instagram")).not.toContain("https://");
    expect(captionFor(p, "google")).not.toContain("#");
    expect(captionFor(p, "whatsapp")).toContain("src=wa");
  });
  it("checks posts before saving", () => {
    expect(validatePost(post()).ok).toBe(true);
    expect(validatePost(post({ text: "" })).ok).toBe(false);
    expect(validatePost(post({ text: "New vape flavours in" })).ok).toBe(false);
    expect(validatePost(post({ image: "", channels: ["instagram"] })).ok).toBe(false);
    expect(validatePost(post({ channels: [] })).ok).toBe(false);
    expect(validatePost(post({ googleKind: "OFFER", channels: ["google"], offerTitle: "", offerStart: "", offerEnd: "" })).ok).toBe(false);
  });
});
