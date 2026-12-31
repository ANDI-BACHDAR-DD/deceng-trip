import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { COUNTRIES, PLACES } from "@/data/places";
import { MILESTONES, PRESETS } from "@/data/presets";
import { rinjani, samples, zurich } from "@/data/samples";
import { database } from "@/db/client";
import { readAll } from "@/db/records";
import { seal, shred, unseal } from "@/db/vault";
import { settle, shares, standings } from "@/lib/settle";
import { addDays, daysBetween, isDay, isZone, moment } from "@/lib/time";
import { load, loads } from "@/lib/weight";
import { useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";

const TODAY = "2026-12-31";

describe("the places", () => {
  it("have zones that the browser knows, countries with a number to call first, and no code twice", () => {
    expect(new Set(PLACES.map(({ code }) => code)).size).toBe(PLACES.length);
    for (const place of PLACES) {
      expect(place.code).toMatch(/^[A-Z]{3}$/);
      expect([place.city, isZone(place.zone)]).toEqual([place.city, true]);
      expect(COUNTRIES[place.country]?.numbers.filter(({ first }) => first)).toHaveLength(1);
    }
    expect(COUNTRIES.CH!.numbers.map(({ number }) => number)).toEqual(expect.arrayContaining(["112", "117", "118", "144"]));
  });
});

describe("the samples", () => {
  it("start on a Saturday in about two weeks, and on the day before the race", () => {
    const [swiss, race] = samples(TODAY, 1);
    expect(swiss!.trips[0]).toMatchObject({ start: "2027-01-16", end: "2027-01-22", home: { code: "YIA" }, dest: { code: "ZRH", zone: "Europe/Zurich" } });
    expect(race!.trips[0]).toMatchObject({ start: "2027-05-06", end: "2027-05-09", dest: { code: "LOP", zone: "Asia/Makassar" }, members: { length: 4 } });
  });
  it("are always ahead when they are made, on the right day of the week", () => {
    for (let i = 0; i < 400; i++) {
      const today = addDays(TODAY, i);
      const [swiss, race] = samples(today, 1).map(({ trips }) => trips[0]!);
      expect(new Date(swiss!.start).getUTCDay()).toBe(6);
      expect([daysBetween(today, swiss!.start) >= 11, daysBetween(today, swiss!.start) <= 17, race!.start > today]).toEqual([true, true, true]);
    }
  });
  it("hold together: ids, days, zones, and arrivals after departures", () => {
    for (const data of samples(TODAY, 1)) {
      const trip = data.trips[0]!;
      const ids = [...data.events, ...data.items, ...data.expenses, ...data.milestones].map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
      let before = 0;
      for (const event of data.events) {
        expect([event.title, isDay(event.date) && event.date >= trip.start && event.date <= trip.end]).toEqual([event.title, true]);
        const start = moment(event.date, event.time!, event.zone);
        expect([event.title, start >= before]).toEqual([event.title, true]);
        before = start;
        if (event.endTime) expect([event.title, moment(event.endDate!, event.endTime, event.endZone) > start]).toEqual([event.title, true]);
        if (event.pass.ref) expect(event.pass.ref).toMatch(/^SAMPL/);
      }
      for (const expense of data.expenses) expect(Object.values(shares(expense, trip.members)).reduce((a, b) => a + b, 0)).toBe(expense.amount);
    }
  });
  it("shows a suitcase that is 1.2 kg too heavy, and a vest that is close to its limit", () => {
    const swiss = zurich(TODAY, 1);
    expect(load("checked", swiss.items, swiss.trips[0]!.limits)).toMatchObject({ state: "over", excess: 1_200 });
    expect(load("cabin", swiss.items, swiss.trips[0]!.limits).state).toBe("ok");
    const race = rinjani(TODAY, 1);
    expect(load("vest", race.items, race.trips[0]!.limits).state).toBe("near");
    expect(loads(race.items, race.trips[0]!.limits).filter(({ state }) => state === "over")).toEqual([]);
  });
  it("can be settled with few transfers", () => {
    const race = rinjani(TODAY, 1);
    const transfers = settle(standings(race.trips[0]!.members, race.expenses, "IDR"));
    expect(transfers.length).toBeGreaterThan(1);
    expect(transfers.length).toBeLessThanOrEqual(3);
  });
});

describe("the presets", () => {
  it("name each thing once, and never put a power bank into checked baggage", () => {
    for (const preset of PRESETS) {
      expect(new Set(preset.items.map(({ name }) => name)).size).toBe(preset.items.length);
      for (const item of preset.items) if (/power bank|battery|lamp/i.test(item.name)) expect(item.bag).not.toBe("checked");
    }
    for (const list of Object.values(MILESTONES)) expect(new Set(list.map(({ days }) => days))).toEqual(new Set([30, 14, 7, 1]));
  });
});

describe("the storage", () => {
  const store = () => useTrips.getState();
  const settled = () => new Promise((resolve) => setTimeout(resolve, 30));
  beforeEach(async () => {
    const db = await database();
    await Promise.all((["trips", "events", "items", "expenses", "milestones", "files", "blobs", "gone", "settings"] as const).map((name) => db.clear(name)));
    useTrips.setState({ trips: [], events: [], items: [], expenses: [], milestones: [], files: [], ready: false, safe: true });
  });
  it("brings the samples once, and not again after they were deleted", async () => {
    await store().boot();
    await settled();
    expect(store().trips.map(({ id }) => id)).toEqual(["sample-zurich", "sample-rinjani"]);
    expect((await readAll()).events.length).toBe(store().events.length);
    for (const { id } of store().trips) store().dropTrip(id);
    await settled();
    expect(await readAll()).toMatchObject({ trips: [], events: [], items: [], expenses: [], milestones: [] });
    await store().boot();
    expect(store().trips).toEqual([]);
  });
  it("brings a deleted trip back with everything in it", async () => {
    await store().boot();
    const before = [store().events.length, store().items.length, store().expenses.length];
    store().dropTrip("sample-rinjani");
    expect(store().trips).toHaveLength(1);
    useUi.getState().toast!.undo!();
    await settled();
    expect([store().events.length, store().items.length, store().expenses.length]).toEqual(before);
    expect((await readAll()).trips).toHaveLength(2);
    expect(await (await database()).count("gone")).toBe(0);
  });
  it("makes a trip with its milestones, and remembers what was deleted", async () => {
    const { home, dest, limits } = zurich(TODAY, 1).trips[0]!;
    const id = store().create({ name: "Test", kind: "leisure", home, dest, start: TODAY, end: addDays(TODAY, 2), base: "EUR", budget: null, members: [{ id: "me", name: "Me" }], limits });
    expect(store().milestones.every(({ tripId }) => tripId === id)).toBe(true);
    const [first] = store().milestones;
    store().drop("milestones", [first!.id]);
    await settled();
    expect(await (await database()).getAll("gone")).toMatchObject([{ id: first!.id, table: "milestones" }]);
  });
  it("keeps what expenses are worth when the base currency changes", async () => {
    await store().boot();
    const total = () => standings(store().trips[1]!.members, store().expenses.filter(({ tripId }) => tripId === "sample-rinjani"), store().trips[1]!.base);
    const before = total().map(({ balance }) => balance / 21_286.45);
    store().rebase("sample-rinjani", "CHF");
    total().forEach(({ balance }, i) => expect(balance / 100).toBeCloseTo(before[i]!, 0));
    expect(total().reduce((sum, { balance }) => sum + balance, 0)).toBe(0);
  });
  it("keeps tickets encrypted", async () => {
    const text = "PNR SAMPL1 seat 12A";
    await seal("f1", new TextEncoder().encode(text).buffer as ArrayBuffer);
    const row = await (await database()).get("blobs", "f1");
    expect(new TextDecoder().decode(row!.data)).not.toContain("SAMPL1");
    expect(new TextDecoder().decode((await unseal("f1"))!)).toBe(text);
    await shred(["f1"]);
    expect(await unseal("f1")).toBeNull();
  });
});
