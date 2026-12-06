import { BUSINESSES, type BizId } from "@/config/businesses";

/** Wording and links used by the Google posts & reviews screens, per business. */
export type PostTemplate = { label: string; kind: "STANDARD" | "OFFER" | "EVENT"; summary: string; title?: string };
export type GoogleProfile = {
  /** "" = Londis; otherwise added to admin API calls as ?b=… */
  q: string;
  team: string;
  contact: string;
  reviewLink: string;
  reviewShort: string;
  ask: string;
  card: { big: string; small: string; color: string };
  templates: PostTemplate[];
};

const londisLink = "https://friendsfood.co.uk/review";
export const LONDIS: GoogleProfile = {
  q: "",
  team: "The Londis Bath Lane team",
  contact: "info@friendsfood.co.uk or 0116 319 4464",
  reviewLink: londisLink,
  reviewShort: "friendsfood.co.uk/review",
  ask: `Hi! Thanks for shopping at Londis Bath Lane. If you have a minute, we'd love to hear how we did. You can leave a Google review here: ${londisLink}`,
  card: { big: "Londis", small: "BATH LANE", color: "#2F8F3A" },
  templates: [
    {
      label: "Weekly deals",
      kind: "OFFER",
      title: "This week's deals",
      summary:
        "Great deals in store this week at Londis Bath Lane! Pop in for [deal 1], [deal 2] and [deal 3]. While stocks last. 105 Bath Lane, Leicester LE3 5AU.",
    },
    {
      label: "New in store",
      kind: "STANDARD",
      summary:
        "New in at Londis Bath Lane: [product]. Come and try it — we're open 7 days, early till late. 105 Bath Lane, Leicester LE3 5AU.",
    },
    {
      label: "Drinks for the weekend",
      kind: "STANDARD",
      summary:
        "Weekend sorted 🍻 Cold beers, wines, spirits and soft drinks, plus snacks and party essentials at Londis Bath Lane. Open till 11pm. Challenge 25 applies.",
    },
    {
      label: "Services",
      kind: "STANDARD",
      summary:
        "Did you know? At Londis Bath Lane you can pay bills with PayPoint and Payzone, play the National Lottery, send and collect parcels and get cashback — all under one roof.",
    },
  ],
};

const link = (id: BizId) => `${BUSINESSES[id].publicUrl}/review`;

export const PROFILES: Record<BizId, GoogleProfile> = {
  western: {
    q: "?b=western",
    team: "The Western Local team",
    contact: "rdstore.western@gmail.com or 0116 226 1273",
    reviewLink: link("western"),
    reviewShort: link("western").replace("https://", ""),
    ask: `Hi! Thanks for shopping at Western Local. If you have a minute, we'd love to hear how we did. You can leave a Google review here: ${link("western")}`,
    card: { big: "Western Local", small: "WESTERN ROAD", color: "#C8102E" },
    templates: [
      {
        label: "Weekly deals",
        kind: "OFFER",
        title: "This week's deals",
        summary:
          "Great deals at Western Local this week! Pop in for [deal 1], [deal 2] and [deal 3]. While stocks last. 12 Western Road, Leicester LE3 0GA.",
      },
      {
        label: "New in store",
        kind: "STANDARD",
        summary: "New in at Western Local: [product]. Open 7 days till 11pm on Western Road.",
      },
      {
        label: "Parcels",
        kind: "STANDARD",
        summary:
          "Sending or collecting a parcel? Western Local is an Amazon Counter, a Royal Mail / Collect+ point and a Relay drop-off — open 7 days till 11pm, 12 Western Road.",
      },
      {
        label: "Fresh fruit & veg",
        kind: "STANDARD",
        summary: "Fresh fruit and vegetables in today at Western Local, plus everything else for tonight's dinner. Open till 11pm.",
      },
    ],
  },
  nrp: {
    q: "?b=nrp",
    team: "NRP Agro Chemicals",
    contact: "+94 77 567 0566",
    reviewLink: link("nrp"),
    reviewShort: link("nrp").replace("https://", ""),
    ask: `Thank you for buying from NRP Agro Chemicals! Please share your experience on Google: ${link("nrp")} | NRP Agro Chemicals இல் வாங்கியதற்கு நன்றி! உங்கள் அனுபவத்தை Google இல் பகிருங்கள்: ${link("nrp")}`,
    card: { big: "NRP Agro", small: "SANNASI PARANTHAN", color: "#15803D" },
    templates: [
      {
        label: "New stock",
        kind: "STANDARD",
        summary:
          "New stock in at NRP Agro Chemicals: [product]. Visit us on Nedunkerney Road, Sannasi Paranthan. புதிய இருப்பு வந்துள்ளது: [பொருள்].",
      },
      {
        label: "Season ready",
        kind: "STANDARD",
        summary:
          "Get ready for the season — seeds, fertilisers, agro-chemicals, sprayers and farm tools at fair prices at NRP Agro Chemicals. பருவத்துக்குத் தேவையான விதைகள், உரங்கள் மற்றும் கருவிகள் எம்மிடம்.",
      },
      {
        label: "Offer",
        kind: "OFFER",
        title: "Special offer",
        summary: "Special price on [product] at NRP Agro Chemicals while stocks last. [பொருள்] சிறப்பு விலையில்.",
      },
    ],
  },
};
