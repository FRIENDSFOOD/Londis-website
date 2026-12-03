import { describe, expect, it } from "vitest";
import { pickShop, toHygiene } from "./hygiene";

describe("FSA food hygiene rating", () => {
  const list = [
    { FHRSID: 1, BusinessName: "Pizza Place", PostCode: "LE3 5AU", AddressLine1: "101 Bath Lane", RatingValue: "3" },
    { FHRSID: 2, BusinessName: "Londis", PostCode: "LE4 4BH", RatingValue: "5" },
    {
      FHRSID: 3,
      BusinessName: "R N Supermarket - Londis",
      AddressLine1: "Merlin Heights",
      AddressLine2: "105 Bath Lane",
      PostCode: "LE3 5AU",
      RatingValue: "5",
      RatingDate: "2025-02-27T00:00:00",
    },
  ];
  it("finds our shop at LE3 5AU, not another Londis", () => {
    expect(pickShop(list)?.FHRSID).toBe(3);
    expect(pickShop(list.slice(0, 2))).toBeNull();
  });
  it("links to the FSA page and the official badge", () => {
    expect(toHygiene(list[2])).toEqual({
      id: 3,
      name: "R N Supermarket - Londis",
      rating: "5",
      date: "2025-02-27",
      url: "https://ratings.food.gov.uk/business/3",
      badge: "https://ratings.food.gov.uk/embed/badges/fhrs/3/fhrs-badge-5.svg",
    });
    expect(toHygiene({ FHRSID: 9, RatingValue: "AwaitingInspection" }).badge).toBeNull();
  });
});
