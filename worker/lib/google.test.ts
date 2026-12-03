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
