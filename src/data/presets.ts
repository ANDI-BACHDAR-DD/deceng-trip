import type { Bag, Phase, TripKind } from "@/lib/types";

export type PresetItem = { name: string; category: string; bag: Bag; grams: number | null; quantity?: number; must?: true };
export type PresetId = "race" | "study" | "weekend";
export type Preset = { id: PresetId; name: string; detail: string; source?: { label: string; url: string }; items: readonly PresetItem[] };

type Row = [name: string, grams: number | null, quantity?: number, must?: "must"];
const group = (category: string, bag: Bag, rows: readonly Row[]): PresetItem[] => rows.map(([name, grams, quantity, must]) => ({ name, category, bag, grams, ...(quantity ? { quantity } : {}), ...(must ? { must: true as const } : {}) }));

/** The weights are those of common products. They are a start, and a kitchen scale is better. */
export const PRESETS: readonly Preset[] = [
  {
    id: "race",
    name: "Trail race, mandatory gear",
    detail: "What the Rinjani 100 asks of runners on 100 km, and what most of them carry besides",
    source: { label: "Rules of the Rinjani 100", url: "https://fonesport.id/rinjani100/rules-regulations" },
    items: [
      ...group("Mandatory", "vest", [["Hydration vest, 12 L", 280, 1, "must"], ["Water, at least 1 L", 1_000, 1, "must"], ["Headlamp with full battery", 95, 1, "must"], ["Second lamp", 60, 1, "must"], ["Spare battery", 50, 1, "must"], ["Waterproof jacket", 210, 1, "must"], ["Emergency blanket", 60, 1, "must"], ["Whistle", 8, 1, "must"], ["Cup or soft flask, 150 ml", 25, 1, "must"], ["First aid kit", 120, 1, "must"], ["Own medicines", 30, 1, "must"], ["Gels and bars", 45, 12, "must"]]),
      ...group("In the vest", "vest", [["Phone in a dry bag", 210], ["Salt tablets", 25], ["Buff and thin gloves", 70], ["Cash and ID card", 20]]),
      ...group("On you", "worn", [["Trail shoes", 580], ["GPS watch", 60], ["Trekking poles", 380], ["Cap and sunglasses", 90]]),
      ...group("Drop bag and after", "checked", [["Warm jacket", 420], ["Dry shirt and shorts", 320, 2], ["Socks", 55, 4], ["Sandals", 480], ["Towel", 220], ["Toiletries", 450], ["Sunscreen and anti-chafe", 180], ["Spare trail shoes", 600]]),
      ...group("Papers", "cabin", [["Race confirmation and ID card", 30, 1, "must"], ["Insurance card", 10, 1, "must"], ["Power bank, up to 100 Wh", 350], ["Chargers and cable", 160]]),
    ],
  },
  {
    id: "study",
    name: "International study and flight",
    detail: "For a move to Switzerland or another country in Europe",
    source: { label: "Swiss embassy, long stay visa", url: "https://www.eda.admin.ch/countries/indonesia/en/home/visa/entry-ch/more-90-days/documents-national.html" },
    items: [
      ...group("Papers", "cabin", [["Passport with visa D", 60, 1, "must"], ["Letter of admission or contract", 40, 1, "must"], ["Diplomas and transcripts, with translation", 350, 1, "must"], ["Proof of address and of money", 60, 1, "must"], ["Insurance papers", 40, 1, "must"], ["Passport photos", 10, 4]]),
      ...group("Electronics", "cabin", [["Laptop and charger", 1_900], ["Phone charger", 90], ["Power bank, up to 100 Wh", 350], ["Headphones", 260], ["Adapter to type J", 70, 2]]),
      ...group("For the flight", "cabin", [["Medicines with prescription", 180], ["Liquids under 100 ml, in one bag", 420], ["Light jacket", 380], ["Spare shirt and underwear", 320]]),
      ...group("On you", "worn", [["Winter coat", 1_300], ["Boots", 1_100]]),
      ...group("Clothes", "checked", [["Sweaters", 480, 3], ["Shirts", 190, 7], ["Trousers", 560, 3], ["Thermal underwear", 210, 3], ["Underwear and socks", 75, 10], ["Gloves, scarf and hat", 260], ["Formal set and batik", 1_100], ["Shoes", 900]]),
      ...group("From home", "checked", [["Spices and instant food", 2_400], ["Rice cooker, small", 1_600], ["Prayer set or a book of yours", 600], ["Gifts", 1_200]]),
      ...group("Household", "checked", [["Toiletries for two weeks", 1_300], ["Towels", 450, 2], ["Bed sheet", 900], ["Stationery and notebooks", 1_100], ["The suitcase itself", 3_800]]),
    ],
  },
  {
    id: "weekend",
    name: "Weekend family trip",
    detail: "Two or three days, with children",
    items: [
      ...group("Clothes", "checked", [["Shirts", 180, 6], ["Trousers", 420, 3], ["Underwear and socks", 70, 9], ["Sweaters", 380, 3], ["Swimwear", 150, 3]]),
      ...group("For children", "cabin", [["Snacks", 120, 4], ["Favourite toy", 200], ["Wet wipes", 220], ["Water bottle", 180, 2]]),
      ...group("Health", "cabin", [["Toiletries", 500], ["Own medicines", 120], ["Plasters and thermometer", 140], ["Sunscreen and insect spray", 220]]),
      ...group("Electronics", "cabin", [["Chargers", 180], ["Power bank, up to 100 Wh", 350]]),
      ...group("Papers", "worn", [["ID cards and family card", 40, 1, "must"], ["Tickets and booking codes", 10, 1, "must"], ["Cash", 40]]),
      ...group("The bag itself", "checked", [["Empty bag", 1_100]]),
    ],
  },
];
export const presetFor: Record<TripKind, PresetId> = { study: "study", race: "race", leisure: "weekend" };

export type MilestoneSeed = { days: Phase; title: string; detail: string };
const common: readonly MilestoneSeed[] = [
  { days: 7, title: "Exchange money, tell the bank", detail: "Some cash of the country for the first day. Cards often have to be allowed for use abroad." },
  { days: 1, title: "Check in online", detail: "Save the boarding pass in the itinerary, so that it opens without a connection." },
  { days: 1, title: "Download offline maps", detail: "The city, the way from the airport and the area around the hotel." },
  { days: 1, title: "Weigh the bags", detail: "With everything in them. The limit of the ticket counts, not the usual one." },
];
/** What has to happen before departure, by the number of days that are left. */
export const MILESTONES: Record<TripKind, readonly MilestoneSeed[]> = {
  study: [
    { days: 30, title: "Visa D is in the passport", detail: "The Swiss embassy names 8 to 12 weeks for it, so apply about three months ahead. At 30 days it should be done." },
    { days: 30, title: "Health insurance", detail: "Travel cover for the way, and an offer for the insurance that is compulsory in Switzerland within three months." },
    { days: 30, title: "Copies of all papers", detail: "Passport, visa, contract and diplomas. One set on paper, one in this app." },
    { days: 14, title: "Room for the first weeks", detail: "Address and phone number of the host. The commune asks for them when you register." },
    { days: 14, title: "Buy adapters to type J", detail: "The thin plug with two round pins fits Swiss sockets. The thick round one (type F) does not." },
    { days: 7, title: "eSIM or roaming", detail: "Install it at home. It needs a connection once." },
    ...common,
  ],
  race: [
    { days: 30, title: "Medical certificate and insurance", detail: "Many races ask for both. Check the date that they accept." },
    { days: 30, title: "Last long run with the full vest", detail: "With everything that is mandatory in it, and wet once." },
    { days: 14, title: "Mandatory gear is complete", detail: "Compare the list with the rules of this year. They change." },
    { days: 14, title: "Transport from the airport", detail: "A car for the whole group, also for the early way back." },
    { days: 7, title: "Weather and trail status", detail: "Read what the national park and the organiser say." },
    { days: 1, title: "Charge lamps, watch and phone", detail: "And put the spare batteries in." },
    ...common.filter(({ title }) => !title.startsWith("Exchange")),
  ],
  leisure: [
    { days: 30, title: "Passports and visas", detail: "Many countries want a passport that is valid for six more months." },
    { days: 30, title: "Travel insurance", detail: "Before anything can happen that it should cover." },
    { days: 14, title: "Book what sells out", detail: "Trains, museums and tables for a group." },
    { days: 7, title: "eSIM or roaming", detail: "Install it at home. It needs a connection once." },
    ...common,
  ],
};
