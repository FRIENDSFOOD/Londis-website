import { site, type DayHours, type SeasonalHours } from "../../src/config/site";

/**
 * Google-readable shop details (schema.org), built from the LIVE hours saved in admin,
 * so Google always sees the same opening times as customers.
 */
export function shopJsonLd(hours: DayHours[], seasonal: SeasonalHours[], todayIso: string) {
  const weekly = hours
    .filter((h) => !h.closed && h.open && h.close)
    .map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${h.day}`,
      opens: h.open,
      closes: h.close === "24:00" ? "23:59" : h.close,
    }));
  const special = seasonal
    .map((s) => ({ ...s, start: s.date ?? s.from, end: s.date ?? s.to ?? s.from }))
    .filter((s) => s.start && s.end && s.end >= todayIso)
    .slice(0, 20)
    .map((s) => ({
      "@type": "OpeningHoursSpecification",
      name: s.name,
      validFrom: s.start,
      validThrough: s.end,
      ...(s.closed || !s.open || !s.close ? { opens: "00:00", closes: "00:00" } : { opens: s.open, closes: s.close }),
    }));
  return {
    "@context": "https://schema.org",
    "@type": "ConvenienceStore",
    "@id": "https://friendsfood.co.uk/#shop",
    name: "Londis Bath Lane",
    alternateName: ["Londis Supermarket", "Londis (Bath Lane)"],
    legalName: "FRIENDS FOOD RETAIL LIMITED",
    description:
      "Convenience store and off licence on Bath Lane, Leicester: fresh groceries, bakery, beers, wines & spirits, snacks, household essentials, PayPoint, Payzone, National Lottery and parcel services. Open 7 days.",
    url: "https://friendsfood.co.uk/",
    logo: "https://friendsfood.co.uk/icon-512.png",
    image: ["https://friendsfood.co.uk/images/storefront-1600.webp"],
    telephone: "+44 116 319 4464",
    email: "info@friendsfood.co.uk",
    priceRange: "£",
    currenciesAccepted: "GBP",
    paymentAccepted: "Cash, Credit Card, Debit Card, Contactless",
    foundingDate: "2018",
    address: {
      "@type": "PostalAddress",
      streetAddress: "105 Bath Lane",
      addressLocality: "Leicester",
      postalCode: "LE3 5AU",
      addressCountry: "GB",
    },
    hasMap: site.googleMapsUrl,
    sameAs: [site.googleMapsUrl, ...Object.values(site.social ?? {}).filter(Boolean)],
    openingHoursSpecification: [...weekly, ...special],
  };
}
