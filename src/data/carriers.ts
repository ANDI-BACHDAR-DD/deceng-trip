import type { Spot } from "@/lib/types";
import { PLACES } from "./places";

/** Airlines by the two signs in front of a flight number. Only these count as flights, so that "A4 210" in a mail does not. */
export const AIRLINES: Record<string, string> = {
  GA: "Garuda Indonesia", QG: "Citilink", ID: "Batik Air", JT: "Lion Air", IW: "Wings Air", IU: "Super Air Jet", IP: "Pelita Air", "8B": "TransNusa", QZ: "Indonesia AirAsia", SJ: "Sriwijaya Air",
  AK: "AirAsia", D7: "AirAsia X", FD: "Thai AirAsia", MH: "Malaysia Airlines", OD: "Batik Air Malaysia", SQ: "Singapore Airlines", TR: "Scoot", TG: "Thai Airways", VN: "Vietnam Airlines", VJ: "VietJet", PR: "Philippine Airlines", "5J": "Cebu Pacific",
  QR: "Qatar Airways", EK: "Emirates", EY: "Etihad", SV: "Saudia", WY: "Oman Air", TK: "Turkish Airlines", LX: "SWISS", LH: "Lufthansa", OS: "Austrian", WK: "Edelweiss", EW: "Eurowings", KL: "KLM", AF: "Air France", BA: "British Airways", IB: "Iberia", VY: "Vueling", AZ: "ITA Airways", SK: "SAS", AY: "Finnair", LO: "LOT", U2: "easyJet", FR: "Ryanair", W6: "Wizz Air",
  JL: "Japan Airlines", NH: "ANA", KE: "Korean Air", OZ: "Asiana", CX: "Cathay Pacific", CI: "China Airlines", BR: "EVA Air", CA: "Air China", MU: "China Eastern", CZ: "China Southern", AI: "Air India", "6E": "IndiGo", QF: "Qantas", JQ: "Jetstar", NZ: "Air New Zealand", UA: "United", AA: "American Airlines", DL: "Delta", AC: "Air Canada",
};

const MORE: readonly [zone: string, country: string, ...cities: string[]][] = [
  ["Asia/Jakarta", "ID", "HLP Jakarta Halim", "JOG Yogyakarta Adisutjipto", "PKU Pekanbaru", "BTJ Banda Aceh", "BTH Batam", "TKG Lampung", "DJB Jambi", "BKS Bengkulu", "TNJ Tanjung Pinang"],
  ["Asia/Makassar", "ID", "KOE Kupang", "BDJ Banjarmasin", "TRK Tarakan", "PLW Palu", "KDI Kendari", "AAP Samarinda", "BMU Bima", "ENE Ende", "MOF Maumere"],
  ["Asia/Jayapura", "ID", "TIM Timika", "BIK Biak", "MKQ Merauke", "TTE Ternate"],
  ["Asia/Hong_Kong", "HK", "HKG Hong Kong"], ["Asia/Taipei", "TW", "TPE Taipei"], ["Asia/Shanghai", "CN", "PVG Shanghai", "PEK Beijing", "CAN Guangzhou"], ["Asia/Manila", "PH", "MNL Manila", "CEB Cebu"], ["Asia/Ho_Chi_Minh", "VN", "SGN Ho Chi Minh City", "HAN Hanoi", "DAD Da Nang"],
  ["Asia/Kolkata", "IN", "DEL Delhi", "BOM Mumbai", "MAA Chennai"], ["Asia/Colombo", "LK", "CMB Colombo"], ["Asia/Kathmandu", "NP", "KTM Kathmandu"], ["Asia/Tokyo", "JP", "NRT Tokyo Narita", "FUK Fukuoka", "NGO Nagoya"], ["Asia/Seoul", "KR", "PUS Busan", "GMP Seoul Gimpo"], ["Asia/Bangkok", "TH", "DMK Bangkok Don Mueang"], ["Asia/Kuala_Lumpur", "MY", "KCH Kuching", "LGK Langkawi"], ["Asia/Brunei", "BN", "BWN Brunei"],
  ["Asia/Dubai", "AE", "AUH Abu Dhabi"], ["Asia/Muscat", "OM", "MCT Muscat"], ["Asia/Kuwait", "KW", "KWI Kuwait"], ["Africa/Cairo", "EG", "CAI Cairo"], ["Africa/Addis_Ababa", "ET", "ADD Addis Ababa"], ["Europe/Istanbul", "TR", "SAW Istanbul Sabiha"],
  ["Europe/Copenhagen", "DK", "CPH Copenhagen"], ["Europe/Oslo", "NO", "OSL Oslo"], ["Europe/Stockholm", "SE", "ARN Stockholm"], ["Europe/Helsinki", "FI", "HEL Helsinki"], ["Europe/Warsaw", "PL", "WAW Warsaw"], ["Europe/Prague", "CZ", "PRG Prague"], ["Europe/Budapest", "HU", "BUD Budapest"], ["Europe/Athens", "GR", "ATH Athens"], ["Europe/Lisbon", "PT", "LIS Lisbon"], ["Europe/Dublin", "IE", "DUB Dublin"], ["Europe/Brussels", "BE", "BRU Brussels"], ["Europe/London", "GB", "LGW London Gatwick", "STN London Stansted", "MAN Manchester"], ["Europe/Paris", "FR", "ORY Paris Orly", "NCE Nice"], ["Europe/Berlin", "DE", "DUS Dusseldorf", "STR Stuttgart"], ["Europe/Rome", "IT", "LIN Milan Linate", "BGY Bergamo", "NAP Naples"],
  ["Australia/Perth", "AU", "PER Perth"], ["Australia/Brisbane", "AU", "BNE Brisbane"], ["Pacific/Auckland", "NZ", "AKL Auckland"], ["America/New_York", "US", "EWR Newark", "BOS Boston", "IAD Washington"], ["America/Chicago", "US", "ORD Chicago"], ["America/Toronto", "CA", "YYZ Toronto"], ["America/Vancouver", "CA", "YVR Vancouver"],
];
/** Every airport that the reader for bookings knows, with its time zone. */
export const AIRPORTS: ReadonlyMap<string, Spot> = new Map([...PLACES, ...MORE.flatMap(([zone, country, ...cities]) => cities.map((text): Spot => ({ code: text.slice(0, 3), city: text.slice(4), country, zone })))].map((spot) => [spot.code, spot]));
