import { describe, expect, it } from "vitest";
import { isLive, newDeal, validateDeals, validityLine } from "../../src/config/deals";

const ok = (o = {}) => ({ ...newDeal("western"), productName: "Juice", price: "£1", ...o });

describe("deals", () => {
  it("accepts a normal deal", () => {
    const r = validateDeals([ok()]);
    expect(r.ok).toBe(true);
  });
  it("blocks tobacco and vape adverts", () => {
    for (const w of ["Cigarettes 20s", "Elf Bar 600", "vape juice", "Rolling papers"]) {
      const r = validateDeals([ok({ productName: w })]);
      expect(r.ok).toBe(false);
    }
  });
  it("rejects html, bad colours and back-to-front dates", () => {
    expect(validateDeals([ok({ title: "<b>x</b>" })]).ok).toBe(false);
    expect(validateDeals([ok({ bg: "red" })]).ok).toBe(false);
    expect(validateDeals([ok({ validFrom: "2026-12-10", validTo: "2026-12-01" })]).ok).toBe(false);
  });
  it("only shows deals inside their dates", () => {
    const d = { ...ok(), validFrom: "2026-12-07", validTo: "2026-12-07" };
    expect(isLive(d, "2026-12-07")).toBe(true);
    expect(isLive(d, "2026-12-08")).toBe(false);
    expect(isLive({ ...d, active: false }, "2026-12-07")).toBe(false);
  });
  it("writes the validity line in UK date format", () => {
    expect(validityLine({ validFrom: "", validTo: "2027-01-03" }, "2026-12-07")).toBe("Offer valid until 03/01/2027");
    expect(validityLine({ validFrom: "2026-12-07", validTo: "2026-12-07" }, "2026-12-07")).toBe("One day only: 07/12/2026");
  });
});
