import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, londonToday, toRegularHours, toSpecialHours } from "./google";

describe("Google hours mapping", () => {
  it("maps weekly hours, skips closed days and rolls overnight closes", () => {
    const r = toRegularHours([
      { day: "Monday", open: "07:00", close: "23:00" },
      { day: "Tuesday", open: "07:00", close: "23:00", closed: true },
      { day: "Sunday", open: "20:00", close: "02:00" },
    ]);
    expect(r.periods).toEqual([
      {
        openDay: "MONDAY",
        openTime: { hours: 7, minutes: 0 },
        closeDay: "MONDAY",
        closeTime: { hours: 23, minutes: 0 },
      },
      {
        openDay: "SUNDAY",
        openTime: { hours: 20, minutes: 0 },
        closeDay: "MONDAY",
        closeTime: { hours: 2, minutes: 0 },
      },
    ]);
  });

  it("maps special hours from today onwards, including closed days and ranges", () => {
    const r = toSpecialHours(
      [
        { name: "Past", date: "2026-11-01", open: "09:00", close: "17:00" },
        { name: "Christmas Eve", date: "2026-12-24", open: "07:00", close: "20:00" },
        { name: "Christmas", from: "2026-12-25", to: "2026-12-26", closed: true },
      ],
      "2026-12-03",
    );
    expect(r.specialHourPeriods).toEqual([
      {
        startDate: { year: 2026, month: 12, day: 24 },
        openTime: { hours: 7, minutes: 0 },
        endDate: { year: 2026, month: 12, day: 24 },
        closeTime: { hours: 20, minutes: 0 },
        closed: false,
      },
      { startDate: { year: 2026, month: 12, day: 25 }, closed: true },
      { startDate: { year: 2026, month: 12, day: 26 }, closed: true },
    ]);
  });

  it("uses the London date", () => {
    expect(londonToday(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
  });

  it("encrypts and decrypts the stored token", async () => {
    const blob = await encryptToken("refresh-123", "secret");
    expect(blob).not.toContain("refresh");
    expect(await decryptToken(blob, "secret")).toBe("refresh-123");
    await expect(decryptToken(blob, "other")).rejects.toThrow();
  });
});

import { shortName, toPublicReviews } from "./google";

describe("Google reviews for the website", () => {
  it("shortens names and keeps the latest reviews with text, any rating", () => {
    expect(shortName("Jane Mary Smith")).toBe("Jane S.");
    expect(shortName("Cher")).toBe("Cher");
    const r = toPublicReviews({
      averageRating: 3.04,
      totalReviewCount: 20,
      reviews: [
        {
          reviewer: { displayName: "Ann Lee" },
          starRating: "FIVE",
          comment: "Great shop",
          createTime: "2026-11-01T10:00:00Z",
        },
        { reviewer: { displayName: "Bob" }, starRating: "TWO", comment: "", createTime: "2026-10-01T10:00:00Z" },
        {
          reviewer: { displayName: "Cal Doe" },
          starRating: "TWO",
          comment: "Slow tills",
          createTime: "2026-09-01T10:00:00Z",
        },
        {
          reviewer: { isAnonymous: true },
          starRating: "FOUR",
          comment: "Nice (Translated by Google) x",
          createTime: "2026-08-01T10:00:00Z",
        },
        { reviewer: { displayName: "Dee" }, starRating: "FIVE", comment: "Extra", createTime: "2026-07-01T10:00:00Z" },
      ],
    });
    expect(r.rating).toBe(3);
    expect(r.count).toBe(20);
    expect(r.reviews.map((x) => [x.author, x.stars, x.text])).toEqual([
      ["Ann L.", 5, "Great shop"],
      ["Cal D.", 2, "Slow tills"],
      ["Google user", 4, "Nice"],
    ]);
  });
});

import { toInsightDays } from "./google";

describe("Google profile insights", () => {
  it("adds up Search and Maps views per day", () => {
    const d = { year: 2026, month: 12, day: 1 };
    const rows = toInsightDays({
      multiDailyMetricTimeSeries: [
        {
          dailyMetricTimeSeries: [
            {
              dailyMetric: "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
              timeSeries: { datedValues: [{ date: d, value: "10" }] },
            },
            {
              dailyMetric: "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
              timeSeries: { datedValues: [{ date: d, value: "2" }] },
            },
            { dailyMetric: "BUSINESS_IMPRESSIONS_MOBILE_MAPS", timeSeries: { datedValues: [{ date: d, value: "7" }] } },
            { dailyMetric: "CALL_CLICKS", timeSeries: { datedValues: [{ date: d }] } },
            { dailyMetric: "BUSINESS_DIRECTION_REQUESTS", timeSeries: { datedValues: [{ date: d, value: "3" }] } },
          ],
        },
      ],
    });
    expect(rows).toEqual([{ day: "2026-12-01", search: 12, maps: 7, calls: 0, directions: 3, website: 0 }]);
  });
});
