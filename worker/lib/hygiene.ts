/** Food Standards Agency (FHRS) rating, from the FSA's free public API. */
export const KV_HYGIENE = "fsa:rating";
export const FSA_POSTCODE = "LE3 5AU";

export type FsaEstablishment = {
  FHRSID: number;
  BusinessName?: string;
  AddressLine1?: string;
  AddressLine2?: string;
  AddressLine3?: string;
  PostCode?: string;
  RatingValue?: string;
  RatingDate?: string;
};

export type Hygiene = { id: number; name: string; rating: string; date: string; url: string; badge: string | null };

/** Picks our shop from the FSA results at our postcode (105 Bath Lane, Londis / R N Supermarket). */
export function pickShop(list: FsaEstablishment[]): FsaEstablishment | null {
  const norm = (s?: string) => (s ?? "").toLowerCase();
  const here = list.filter(
    (e) => norm(e.PostCode).replace(/\s/g, "") === FSA_POSTCODE.toLowerCase().replace(/\s/g, ""),
  );
  return (
    here.find((e) => /londis|r ?n supermarket/.test(norm(e.BusinessName))) ??
    here.find((e) => /105 bath lane/.test(norm(`${e.AddressLine1} ${e.AddressLine2} ${e.AddressLine3}`))) ??
    null
  );
}

export function toHygiene(e: FsaEstablishment): Hygiene {
  const rating = String(e.RatingValue ?? "");
  return {
    id: e.FHRSID,
    name: e.BusinessName ?? "",
    rating,
    date: (e.RatingDate ?? "").slice(0, 10),
    url: `https://ratings.food.gov.uk/business/${e.FHRSID}`,
    // Official FSA online badge (standard style); only for numeric 0–5 ratings.
    badge: /^[0-5]$/.test(rating) ? `https://ratings.food.gov.uk/embed/badges/fhrs/3/fhrs-badge-${rating}.svg` : null,
  };
}
