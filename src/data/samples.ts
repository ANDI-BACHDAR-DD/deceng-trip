import { rateOf, SHIPPED, type Rates } from "@/lib/rates";
import { addDays, nearest, nextRace } from "@/lib/time";
import { NO_PASS, type BillItem, type Currency, type Day, type Everything, type Expense, type Milestone, type PackItem, type Pass, type Split, type Trip, type TripEvent } from "@/lib/types";
import { DEFAULT_LIMITS } from "@/lib/weight";
import { placeBy } from "./places";
import { MILESTONES, PRESETS, type PresetId } from "./presets";

/**
 * Two trips to look around in. The places and rules are real. Flights, codes, prices and times are invented, and every
 * code says so, because a ticket that looks real and is not would be worse than none.
 */
type EventSeed = Pick<TripEvent, "kind" | "title"> & { on: number; time?: string; zone: string; endOn?: number; endTime?: string; endZone?: string; from?: string; to?: string; place?: string; note?: string; pass?: Partial<Pass> };
const stop = (text: string | undefined) => (text ? { code: /^[A-Z]{3} /.test(text) ? text.slice(0, 3) : "", name: /^[A-Z]{3} /.test(text) ? text.slice(4) : text } : null);
const [WIB, WITA, CET, DOHA] = ["Asia/Jakarta", "Asia/Makassar", "Europe/Zurich", "Asia/Qatar"];

function build(trip: Trip, seeds: readonly EventSeed[], packed: (item: PackItem) => boolean, preset: PresetId, change: (item: PackItem) => PackItem | null, done: number, bills: readonly Expense[]): Everything {
  const of = (id: string) => ({ id: `${trip.id}-${id}`, tripId: trip.id, updatedAt: trip.updatedAt });
  const events = seeds.map((seed, i): TripEvent => {
    const date = addDays(trip.start, seed.on);
    return {
      ...of(`e${i}`), kind: seed.kind, title: seed.title, date, time: seed.time ?? null, zone: seed.zone,
      endDate: seed.endTime || seed.endOn !== undefined ? addDays(trip.start, seed.endOn ?? seed.on) : null, endTime: seed.endTime ?? null, endZone: seed.endZone ?? seed.zone,
      from: stop(seed.from), to: stop(seed.to), place: seed.place ?? "", note: seed.note ?? "", pass: { ...NO_PASS, ...seed.pass },
    };
  });
  const items = PRESETS.find(({ id }) => id === preset)!.items.flatMap((item, i) => {
    const made = change({ ...of(`p${i}`), name: item.name, category: item.category, bag: item.bag, grams: item.grams, quantity: item.quantity ?? 1, must: item.must ?? false, packed: false, order: i });
    return made ? [{ ...made, packed: packed(made) }] : [];
  });
  const milestones = MILESTONES[trip.kind].map((seed, i): Milestone => ({ ...of(`m${i}`), ...seed, done: i < done, order: i }));
  return { trips: [trip], events, items, milestones, expenses: [...bills], files: [] };
}

export function zurich(today: Day, now: number, rates: Rates = SHIPPED): Everything {
  const id = "sample-zurich";
  // A Saturday, so that offices and the welcome day fall on working days.
  const start = nearest(addDays(today, 14), 6);
  const trip: Trip = {
    id, updatedAt: now, name: "ETH Zurich Doctoral Orientation & Swiss Rail Expedition", kind: "study", home: placeBy("YIA")!, dest: placeBy("ZRH")!, start, end: addDays(start, 6),
    base: "CHF", budget: 250_000, members: [{ id: "andi", name: "Andi" }, { id: "citra", name: "Citra" }, { id: "yusuf", name: "Yusuf" }], limits: { ...DEFAULT_LIMITS }, sample: true, archived: false,
  };
  const flight = (number: string, seat: string, gate: string, terminal: string): Partial<Pass> => ({ ref: "SAMPL1", carrier: "Sample Air", number, seat, gate, terminal, cabin: "Economy", holder: "Andi" });
  const pass = { ref: "SAMPLE-STP", carrier: "Swiss Travel Pass", number: "", cabin: "2nd class", holder: "Andi" };
  const events: EventSeed[] = [
    { kind: "flight", title: "To Jakarta", on: 0, time: "13:10", zone: WIB, endTime: "14:25", from: "YIA Yogyakarta", to: "CGK Jakarta", place: "Yogyakarta International Airport", note: "Bags are checked through to Zurich.", pass: flight("SA 214", "12A", "3", "") },
    { kind: "flight", title: "To Doha", on: 0, time: "18:40", zone: WIB, endTime: "23:35", endZone: DOHA, from: "CGK Jakarta", to: "DOH Doha", place: "Soekarno-Hatta International Airport Terminal 3", pass: flight("SA 955", "31K", "7", "3") },
    { kind: "flight", title: "To Zurich", on: 1, time: "02:10", zone: DOHA, endTime: "06:45", endZone: CET, from: "DOH Doha", to: "ZRH Zurich", place: "Hamad International Airport", note: "Have the contract and the address at hand for border control.", pass: flight("SA 93", "28K", "C12", "") },
    { kind: "train", title: "Airport to the main station", on: 1, time: "08:12", zone: CET, endTime: "08:23", from: "Zürich Flughafen", to: "Zürich HB", place: "Zürich Flughafen railway station", note: "Trains go every few minutes, so any of them will do.", pass },
    { kind: "stay", title: "Guesthouse near the Limmat", on: 1, time: "15:00", zone: CET, endOn: 6, endTime: "10:00", place: "Limmatquai, 8001 Zürich", note: "Reception closes at 21:00. After that, a code opens the door.", pass: { ref: "SAMPLE-H7", carrier: "Sample Guesthouse", holder: "Andi", cabin: "Room for three" } },
    { kind: "activity", title: "Welcome day for doctoral students", on: 2, time: "09:00", zone: CET, endTime: "12:30", place: "ETH Zürich Hauptgebäude, Rämistrasse 101, 8092 Zürich", note: "Bring passport and contract for the ETH card." },
    { kind: "food", title: "Lunch with the group", on: 2, time: "12:45", zone: CET, place: "ETH Polyterrasse, Leonhardstrasse 34, 8092 Zürich" },
    { kind: "activity", title: "Register at the district office", on: 3, time: "09:30", zone: CET, place: "Kreisbüro Zürich, Stadthausquai 17, 8001 Zürich", note: "Everybody who moves here registers within 14 days, and before the first day of work." },
    { kind: "activity", title: "Lab tour at Hönggerberg", on: 3, time: "14:00", zone: CET, place: "ETH Hönggerberg, Stefano-Franscini-Platz, 8093 Zürich" },
    { kind: "train", title: "Day trip to Lucerne", on: 4, time: "09:10", zone: CET, endTime: "09:51", from: "Zürich HB", to: "Luzern", place: "Zürich Hauptbahnhof", pass },
    { kind: "activity", title: "Chapel Bridge and the lake", on: 4, time: "10:15", zone: CET, place: "Kapellbrücke, Luzern", note: "Boats on the lake are part of the pass." },
    { kind: "train", title: "To Interlaken through Bern", on: 5, time: "08:32", zone: CET, endTime: "10:28", from: "Zürich HB", to: "Interlaken Ost", place: "Zürich Hauptbahnhof", pass },
    { kind: "activity", title: "Lauterbrunnen valley", on: 5, time: "11:30", zone: CET, place: "Staubbachfall, Lauterbrunnen", note: "Snow and ice on the paths in winter. Boots." },
    { kind: "flight", title: "Home through Doha", on: 6, time: "15:25", zone: CET, endTime: "23:10", endZone: DOHA, from: "ZRH Zurich", to: "DOH Doha", place: "Zürich Airport", note: "The connection to Jakarta leaves at 02:40.", pass: flight("SA 96", "30A", "E43", "") },
  ];
  const bill = (n: number, on: number, title: string, category: Expense["category"], amount: number, currency: Currency, paidBy: string, split: Split = { mode: "equal", among: ["andi", "citra", "yusuf"] }): Expense => ({ id: `${id}-x${n}`, tripId: id, updatedAt: now, kind: "expense", title, category, date: addDays(today, on), amount, currency, rate: rateOf(rates, currency, "CHF"), paidBy, split });
  const bills = [
    bill(0, -12, "Guesthouse, five nights", "stay", 84_000, "CHF", "citra"),
    bill(1, -9, "Swiss Travel Pass for three", "transport", 88_500, "CHF", "andi"),
    bill(2, -6, "Travel insurance", "other", 11_700, "EUR", "yusuf"),
    bill(3, -2, "Van to the airport", "transport", 450_000, "IDR", "andi"),
  ];
  // The sample shows a suitcase that is 1.2 kg too heavy, and what to do about it.
  const change = (item: PackItem) => (item.name === "Gifts" ? { ...item, grams: 3_510 } : item);
  return build(trip, events, (item) => item.order % 3 !== 1 && item.order < 32, "study", change, 5, bills);
}

export function rinjani(today: Day, now: number, rates: Rates = SHIPPED): Everything {
  const id = "sample-rinjani";
  const start = addDays(nextRace(today), -1);
  const trip: Trip = {
    id, updatedAt: now, name: "Rinjani 100K Ultra Trail Expedition", kind: "race", home: placeBy("YIA")!, dest: placeBy("LOP")!, start, end: addDays(start, 3),
    base: "IDR", budget: 14_000_000, members: [{ id: "andi", name: "Andi" }, { id: "budi", name: "Budi" }, { id: "citra", name: "Citra" }, { id: "dewi", name: "Dewi" }], limits: { ...DEFAULT_LIMITS, checked: 20_000 }, sample: true, archived: false,
  };
  const flight = (number: string, seat: string, gate: string): Partial<Pass> => ({ ref: "SAMPL2", carrier: "Sample Air", number, seat, gate, terminal: "", cabin: "Economy", holder: "Andi" });
  const events: EventSeed[] = [
    { kind: "flight", title: "To Lombok", on: 0, time: "08:20", zone: WIB, endTime: "11:05", endZone: WITA, from: "YIA Yogyakarta", to: "LOP Lombok", place: "Yogyakarta International Airport", note: "Poles go into the checked bag.", pass: flight("SA 318", "9C", "5") },
    { kind: "car", title: "Van to Sembalun", on: 0, time: "11:45", zone: WITA, endTime: "15:00", from: "Lombok International Airport", to: "Sembalun", place: "Sembalun Lawang, Lombok Timur", note: "About three hours. The last shops are in Aikmel.", pass: { ref: "SAMPLE-V4", carrier: "Sample Rent", number: "", holder: "Budi" } },
    { kind: "stay", title: "Homestay in Sembalun", on: 0, time: "15:30", zone: WITA, endOn: 3, endTime: "07:00", place: "Sembalun Bumbung, Lombok Timur", note: "1,150 m above the sea, so the nights are cold.", pass: { ref: "SAMPLE-H2", carrier: "Sample Homestay", holder: "Citra", cabin: "Two rooms" } },
    { kind: "activity", title: "Race pack and gear check", on: 0, time: "16:30", zone: WITA, place: "Sembalun, Lombok Timur", note: "Bring everything on the mandatory list, the ID card and the insurance card." },
    { kind: "food", title: "Dinner with the team", on: 0, time: "19:00", zone: WITA, place: "Sembalun Lawang, Lombok Timur" },
    { kind: "activity", title: "Start of the 100 km", on: 1, time: "12:00", zone: WITA, place: "Senaru, Lombok Utara", note: "A sample time. The race guide of this year has the real one, the cut-offs and the buses to the start.", pass: { ref: "SAMPLE BIB", carrier: "Rinjani 100", number: "1024", cabin: "100 km", holder: "Andi" } },
    { kind: "activity", title: "Finish and recovery", on: 2, time: "17:00", zone: WITA, place: "Sembalun, Lombok Timur", note: "Dry clothes and sandals are in the drop bag." },
    { kind: "car", title: "Back to the airport", on: 3, time: "07:15", zone: WITA, endTime: "10:30", from: "Sembalun", to: "Lombok International Airport", place: "Sembalun Lawang, Lombok Timur", pass: { ref: "SAMPLE-V4", carrier: "Sample Rent", holder: "Budi" } },
    { kind: "flight", title: "Home", on: 3, time: "13:30", zone: WITA, endTime: "14:15", endZone: WIB, from: "LOP Lombok", to: "YIA Yogyakarta", place: "Lombok International Airport", pass: flight("SA 319", "14D", "2") },
  ];
  const all = ["andi", "budi", "citra", "dewi"];
  const bill = (n: number, title: string, category: Expense["category"], amount: number, currency: Currency, paidBy: string, split: Split = { mode: "equal", among: all }): Expense => ({ id: `${id}-x${n}`, tripId: id, updatedAt: now, kind: "expense", title, category, date: addDays(today, n - 9), amount, currency, rate: rateOf(rates, currency, "IDR"), paidBy, split });
  const menu: BillItem[] = [["Ayam taliwang", 85_000, ["andi", "budi"]], ["Plecing kangkung", 30_000, []], ["Sate rembiga", 70_000, ["citra", "dewi"]], ["Rice for four", 32_000, []], ["Ginger tea", 48_000, []]].map(([name, amount, who], i) => ({ id: `i${i}`, name: name as string, amount: amount as number, who: who as string[] }));
  const bills = [
    bill(0, "Return flights for four", "transport", 7_360_000, "IDR", "andi"),
    bill(1, "Homestay, three nights", "stay", 1_800_000, "IDR", "citra"),
    bill(2, "Van with driver, two ways", "transport", 1_600_000, "IDR", "budi"),
    bill(3, "Gels from Singapore", "gear", 9_600, "SGD", "dewi"),
    bill(4, "Dinner in Mataram, team meeting", "food", 291_500, "IDR", "budi", { mode: "items", items: menu }),
    bill(5, "Second headlamp for Budi", "gear", 425_000, "IDR", "andi", { mode: "custom", amounts: { budi: 425_000 } }),
  ];
  return build(trip, events, (item) => item.bag === "vest" ? item.order % 4 !== 2 : item.order % 5 === 0, "race", (item) => (item.name.startsWith("Water,") ? { ...item, name: "Water, 1.5 L", grams: 1_500 } : item), 1, bills);
}

export const samples = (today: Day, now: number, rates?: Rates): Everything[] => [zurich(today, now, rates), rinjani(today, now, rates)];
