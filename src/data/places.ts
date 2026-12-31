import type { Currency, Spot } from "@/lib/types";

export type Help = { number: string; name: string; /** The one to call when in doubt. */ first?: true };
export type Language = "de" | "id" | "ja" | "en";
export type Country = { name: string; currency: Currency | null; language: Language; numbers: readonly Help[]; note?: string; source?: { label: string; url: string } };

const EU: Help = { number: "112", name: "Any emergency", first: true };
/** Emergency numbers change rarely, but they do. The page that shows them says where they come from. */
export const COUNTRIES: Record<string, Country> = {
  CH: { name: "Switzerland", currency: "CHF", language: "de", numbers: [EU, { number: "117", name: "Police" }, { number: "118", name: "Fire" }, { number: "144", name: "Ambulance" }, { number: "1414", name: "Rega air rescue" }, { number: "145", name: "Poisoning" }], note: "112 works with any SIM card, also without credit. Rega flies only for people with an injury or an illness, or in danger of their life.", source: { label: "ch.ch, the Swiss authorities", url: "https://www.ch.ch/en/safety-and-justice/emergencies-and-danger" } },
  ID: { name: "Indonesia", currency: "IDR", language: "id", numbers: [{ number: "112", name: "Any emergency", first: true }, { number: "110", name: "Police" }, { number: "119", name: "Ambulance" }, { number: "115", name: "Search and rescue" }, { number: "113", name: "Fire" }], note: "112 is answered only in districts that have joined it. On a mountain, try 115 first.", source: { label: "indonesiabaik.id, Ministry of Communication", url: "https://indonesiabaik.id/infografis/nomor-telepon-darurat-saat-kondisi-gawat" } },
  DE: { name: "Germany", currency: "EUR", language: "de", numbers: [EU, { number: "110", name: "Police" }] },
  AT: { name: "Austria", currency: "EUR", language: "de", numbers: [EU, { number: "133", name: "Police" }, { number: "144", name: "Ambulance" }, { number: "122", name: "Fire" }, { number: "140", name: "Mountain rescue" }] },
  FR: { name: "France", currency: "EUR", language: "en", numbers: [EU, { number: "17", name: "Police" }, { number: "15", name: "Ambulance" }, { number: "18", name: "Fire" }] },
  IT: { name: "Italy", currency: "EUR", language: "en", numbers: [EU, { number: "113", name: "Police" }, { number: "118", name: "Ambulance" }, { number: "115", name: "Fire" }] },
  NL: { name: "Netherlands", currency: "EUR", language: "en", numbers: [EU] },
  ES: { name: "Spain", currency: "EUR", language: "en", numbers: [EU] },
  GB: { name: "United Kingdom", currency: null, language: "en", numbers: [{ number: "999", name: "Any emergency", first: true }, { number: "112", name: "The same service" }] },
  TR: { name: "Türkiye", currency: null, language: "en", numbers: [EU] },
  SG: { name: "Singapore", currency: "SGD", language: "en", numbers: [{ number: "995", name: "Ambulance, fire", first: true }, { number: "999", name: "Police" }] },
  MY: { name: "Malaysia", currency: null, language: "en", numbers: [{ number: "999", name: "Any emergency", first: true }] },
  JP: { name: "Japan", currency: "JPY", language: "ja", numbers: [{ number: "119", name: "Ambulance, fire", first: true }, { number: "110", name: "Police" }] },
  KR: { name: "South Korea", currency: null, language: "en", numbers: [{ number: "119", name: "Ambulance, fire", first: true }, { number: "112", name: "Police" }] },
  TH: { name: "Thailand", currency: null, language: "en", numbers: [{ number: "191", name: "Police", first: true }, { number: "1669", name: "Ambulance" }, { number: "199", name: "Fire" }, { number: "1155", name: "Tourist police" }] },
  SA: { name: "Saudi Arabia", currency: null, language: "en", numbers: [{ number: "911", name: "Makkah, Madinah, Riyadh, East", first: true }, { number: "999", name: "Police elsewhere" }, { number: "997", name: "Ambulance elsewhere" }] },
  QA: { name: "Qatar", currency: null, language: "en", numbers: [{ number: "999", name: "Any emergency", first: true }] },
  AE: { name: "United Arab Emirates", currency: null, language: "en", numbers: [{ number: "999", name: "Police", first: true }, { number: "998", name: "Ambulance" }, { number: "997", name: "Fire" }] },
  AU: { name: "Australia", currency: null, language: "en", numbers: [{ number: "000", name: "Any emergency", first: true }, { number: "112", name: "The same, from a mobile" }] },
  US: { name: "United States", currency: "USD", language: "en", numbers: [{ number: "911", name: "Any emergency", first: true }] },
};

const list = (country: string, zone: string, ...cities: string[]): Spot[] => cities.map((text) => ({ code: text.slice(0, 3), city: text.slice(4), country, zone }));
/** Airports to start from and to go to. Anything else can be typed in. */
export const PLACES: readonly Spot[] = [
  ...list("ID", "Asia/Jakarta", "YIA Yogyakarta", "CGK Jakarta", "SUB Surabaya", "SRG Semarang", "SOC Solo", "BDO Bandung", "KNO Medan", "PDG Padang", "PLM Palembang", "PNK Pontianak"),
  ...list("ID", "Asia/Makassar", "DPS Bali", "LOP Lombok", "UPG Makassar", "LBJ Labuan Bajo", "BPN Balikpapan", "MDC Manado"),
  ...list("ID", "Asia/Jayapura", "DJJ Jayapura", "SOQ Sorong", "AMQ Ambon"),
  ...list("CH", "Europe/Zurich", "ZRH Zurich", "GVA Geneva", "BSL Basel"),
  ...list("DE", "Europe/Berlin", "FRA Frankfurt", "MUC Munich", "BER Berlin", "HAM Hamburg"),
  ...list("AT", "Europe/Vienna", "VIE Vienna", "INN Innsbruck"),
  ...list("FR", "Europe/Paris", "CDG Paris", "LYS Lyon"),
  ...list("IT", "Europe/Rome", "MXP Milan", "FCO Rome", "VCE Venice"),
  ...list("NL", "Europe/Amsterdam", "AMS Amsterdam"),
  ...list("ES", "Europe/Madrid", "MAD Madrid", "BCN Barcelona"),
  ...list("GB", "Europe/London", "LHR London", "EDI Edinburgh"),
  ...list("TR", "Europe/Istanbul", "IST Istanbul"),
  ...list("SG", "Asia/Singapore", "SIN Singapore"),
  ...list("MY", "Asia/Kuala_Lumpur", "KUL Kuala Lumpur", "PEN Penang", "BKI Kota Kinabalu"),
  ...list("JP", "Asia/Tokyo", "HND Tokyo", "KIX Osaka", "CTS Sapporo"),
  ...list("KR", "Asia/Seoul", "ICN Seoul"),
  ...list("TH", "Asia/Bangkok", "BKK Bangkok", "CNX Chiang Mai", "HKT Phuket"),
  ...list("SA", "Asia/Riyadh", "JED Jeddah", "MED Madinah", "RUH Riyadh"),
  ...list("QA", "Asia/Qatar", "DOH Doha"),
  ...list("AE", "Asia/Dubai", "DXB Dubai"),
  ...list("AU", "Australia/Sydney", "SYD Sydney", "MEL Melbourne"),
  ...list("US", "America/New_York", "JFK New York"),
  ...list("US", "America/Los_Angeles", "SFO San Francisco", "LAX Los Angeles"),
];
export const placeBy = (code: string): Spot | undefined => PLACES.find((place) => place.code === code.toUpperCase());
export const countryOf = (spot: Spot): Country | undefined => COUNTRIES[spot.country];
