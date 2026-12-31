import { describe, expect, it } from "vitest";
import { allocate, money, moneyShort, readAmount } from "@/lib/money";
import { exchange, isRates, rateOf, readEcb, SHIPPED } from "@/lib/rates";
import { settle, shares, spent, standings, type Transfer } from "@/lib/settle";
import { addDays, daysBetween, daysOf, difference, differenceText, isDay, lasting, moment, nextRace, offsetAt, spanText, stage, stageText, wall, zoneName } from "@/lib/time";
import type { Expense, Member } from "@/lib/types";
import { excessText, kilos, load, loads, readWeight, weightText } from "@/lib/weight";

describe("two time zones", () => {
  const winter = Date.UTC(2027, 0, 14, 5, 0);
  const summer = Date.UTC(2027, 6, 14, 5, 0);
  it("knows the distance between Yogyakarta and Zurich in winter and in summer", () => {
    expect(difference("Asia/Jakarta", "Europe/Zurich", winter)).toBe(-360);
    expect(difference("Asia/Jakarta", "Europe/Zurich", summer)).toBe(-300);
    expect(difference("Asia/Jakarta", "Asia/Makassar", winter)).toBe(60);
    expect([-360, 60, 330, -90, 0, 120].map(differenceText)).toEqual(["-6 hrs", "+1 hr", "+5:30 hrs", "-1:30 hrs", "same time", "+2 hrs"]);
  });
  it("names zones the way people do", () => {
    expect([zoneName("Asia/Jakarta", winter), zoneName("Asia/Makassar", winter), zoneName("Europe/Zurich", winter), zoneName("Europe/Zurich", summer), zoneName("Asia/Kolkata", winter), zoneName("America/New_York", winter)]).toEqual(["WIB", "WITA", "CET", "CEST", "UTC+5:30", "UTC-5"]);
  });
  it("turns a wall clock into a moment and back, also around the change to summer time", () => {
    for (const zone of ["Europe/Zurich", "Asia/Jakarta", "America/New_York", "Asia/Kathmandu", "Australia/Sydney"]) {
      for (let hour = 0; hour < 24 * 400; hour += 7) {
        const at = Date.UTC(2026, 9, 1) + hour * 3_600_000;
        const { day, time } = wall(at, zone);
        // An hour that happens twice in autumn may come back as either of the two.
        expect(Math.abs(moment(day, time, zone) - at) % 3_600_000).toBe(0);
        expect(wall(moment(day, time, zone), zone)).toMatchObject({ day, time });
      }
    }
  });
  it("measures a flight across zones", () => {
    const minutes = (moment("2027-01-15", "06:30", "Europe/Zurich") - moment("2027-01-15", "01:55", "Asia/Qatar")) / 60_000;
    expect([minutes, lasting(minutes), lasting(45), lasting(120)]).toEqual([395, "6 h 35", "45 min", "2 h"]);
    expect(offsetAt(winter, "UTC")).toBe(0);
  });
});

describe("days", () => {
  it("counts them, also over the end of a year and a leap day", () => {
    expect(addDays("2026-12-31", 14)).toBe("2027-01-14");
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(daysOf("2027-05-06", "2027-05-09")).toEqual(["2027-05-06", "2027-05-07", "2027-05-08", "2027-05-09"]);
    expect(["2027-02-29", "2027-13-01", "tomorrow", "2028-02-29"].map(isDay)).toEqual([false, false, false, true]);
  });
  it("says where a trip stands", () => {
    const at = (today: string) => stageText(stage("2027-01-14", "2027-01-20", today));
    expect(["2026-12-31", "2027-01-13", "2027-01-14", "2027-01-20", "2027-01-21"].map(at)).toEqual(["D-14", "D-1", "Day 1 of 7", "Day 7 of 7", "Ended"]);
  });
  it("writes a span without repeating itself", () => {
    expect([spanText("2027-01-14", "2027-01-20"), spanText("2027-01-28", "2027-02-03"), spanText("2026-12-30", "2027-01-02")]).toEqual(["14 to 20 Jan 2027", "28 Jan to 3 Feb 2027", "30 Dec 2026 to 2 Jan 2027"]);
  });
  it("finds the race weekend", () => {
    expect([nextRace("2026-12-31"), nextRace("2027-05-06"), nextRace("2027-05-05")]).toEqual(["2027-05-07", "2028-05-05", "2027-05-07"]);
  });
});

describe("money", () => {
  it("writes each currency in its own way", () => {
    expect([money(420_000, "IDR"), money(124_550, "CHF"), money(-500, "EUR"), money(1_500, "JPY"), moneyShort(8_450_000, "IDR"), moneyShort(1_250_000, "CHF")]).toEqual(["Rp 420.000", "CHF 1,245.50", "-EUR 5.00", "JPY 1,500", "Rp 8,5 jt", "CHF 12,500"]);
  });
  it("reads what people type", () => {
    const idr = ["420.000", "Rp 420.000,-", "420000", "75rb", "1,2jt", "1.250.000", "Rp1.250.000,00", "12 500"].map((text) => readAmount(text, "IDR"));
    expect(idr).toEqual([420_000, 420_000, 420_000, 75_000, 1_200_000, 1_250_000, 1_250_000, 12_500]);
    const chf = ["45.50", "45,5", "CHF 1'245.50", "1,245.50", "1.245,50", "45", "1,245", "0.95"].map((text) => readAmount(text, "CHF"));
    expect(chf).toEqual([4_550, 4_550, 124_550, 124_550, 124_550, 4_500, 124_500, 95]);
    expect(["", "abc", "-5", "1e9", "12..", ".,"].map((text) => readAmount(text, "EUR"))).toEqual([null, null, null, null, 1200, null]);
  });
  it("divides without losing a cent", () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(-100, [1, 1, 1])).toEqual([-34, -33, -33]);
    expect(allocate(10, [0, 0])).toEqual([5, 5]);
    expect(allocate(7, [0, 3, 0, 1])).toEqual([0, 5, 0, 2]);
    let seed = 7;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    for (let i = 0; i < 2_000; i++) {
      const weights = Array.from({ length: 1 + random(9) }, () => random(50));
      const total = random(10_000_000);
      const parts = allocate(total, weights);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
      if (weights.some(Boolean)) weights.forEach((weight, j) => { if (!weight) expect(parts[j]).toBe(0); });
    }
  });
});

describe("exchange rates", () => {
  it("changes money by the rates of the central bank", () => {
    expect(rateOf(SHIPPED, "CHF", "IDR")).toBeCloseTo(21_286.45, 1);
    expect(exchange(10_000, "CHF", "IDR", rateOf(SHIPPED, "CHF", "IDR"))).toBe(2_128_645);
    expect(exchange(1_000_000, "IDR", "CHF", rateOf(SHIPPED, "IDR", "CHF"))).toBe(4_698);
    expect(rateOf(SHIPPED, "USD", "EUR") * rateOf(SHIPPED, "EUR", "USD")).toBeCloseTo(1, 12);
  });
  it("reads the file of the bank, and refuses a damaged one", () => {
    const file = `<gesmes:Envelope><Cube><Cube time='2026-12-30'><Cube currency='USD' rate='1.0597'/><Cube currency='JPY' rate='172.23'/><Cube currency='BGN' rate='1.9558'/><Cube currency='CHF' rate='0.9210'/><Cube currency='IDR' rate='19604.82'/><Cube currency='SGD' rate='1.3800'/></Cube></Cube></gesmes:Envelope>`;
    expect(readEcb(file)).toEqual(SHIPPED);
    expect(readEcb(file.replace("19604.82", "19.6"))).toBeNull();
    expect(readEcb(file.replace(/<Cube currency='SGD'[^>]*>/, ""))).toBeNull();
    expect(readEcb("<html>Sign in to the airport WiFi</html>")).toBeNull();
    expect(isRates({ ...SHIPPED, perEuro: { ...SHIPPED.perEuro, CHF: "1" } })).toBe(false);
  });
});

const crew: Member[] = ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase() }));
const cost = (part: Partial<Expense>): Expense => ({ id: "x", tripId: "t", updatedAt: 0, kind: "expense", title: "", category: "other", date: "2027-05-06", amount: 0, currency: "IDR", rate: 1, paidBy: "a", split: { mode: "equal", among: [] }, ...part });
const applied = (balances: Record<string, number>, transfers: readonly Transfer[]) => {
  const left = { ...balances };
  for (const { from, to, amount } of transfers) {
    expect(amount).toBeGreaterThan(0);
    left[from]! += amount;
    left[to]! -= amount;
  }
  return Object.values(left).every((value) => value === 0);
};

describe("sharing a bill", () => {
  it("splits evenly, among some, or by amounts", () => {
    expect(shares(cost({ amount: 100 }), crew)).toEqual({ a: 25, b: 25, c: 25, d: 25 });
    expect(shares(cost({ amount: 100, split: { mode: "equal", among: ["b", "c", "gone"] } }), crew)).toEqual({ a: 0, b: 50, c: 50, d: 0 });
    expect(shares(cost({ amount: 100, split: { mode: "custom", amounts: { a: 70, d: 30 } } }), crew)).toEqual({ a: 70, b: 0, c: 0, d: 30 });
  });
  it("lets tax and service follow what each one ate", () => {
    const split = { mode: "items" as const, items: [{ id: "1", name: "Sate", amount: 60_000, who: ["a"] }, { id: "2", name: "Plecing", amount: 40_000, who: ["b"] }] };
    expect(shares(cost({ amount: 121_000, split }), crew)).toEqual({ a: 72_600, b: 48_400, c: 0, d: 0 });
    expect(shares(cost({ amount: 90_000, split }), crew)).toEqual({ a: 54_000, b: 36_000, c: 0, d: 0 });
    expect(shares(cost({ amount: 80_000, split: { mode: "items", items: [{ id: "1", name: "Rice", amount: 80_000, who: [] }] } }), crew)).toEqual({ a: 20_000, b: 20_000, c: 20_000, d: 20_000 });
  });
});

describe("settling up", () => {
  const chf = 21_286.45;
  it("brings three currencies together", () => {
    const all = [
      cost({ amount: 40_000, currency: "CHF", rate: chf, paidBy: "a" }),
      cost({ amount: 12_000, currency: "EUR", rate: 19_604.82, paidBy: "b" }),
      cost({ amount: 850_000, paidBy: "c", split: { mode: "equal", among: ["c", "d"] } }),
    ];
    const rows = standings(crew, all, "IDR");
    expect(rows.reduce((sum, row) => sum + row.balance, 0)).toBe(0);
    expect(spent(all, "IDR")).toBe(8_514_580 + 2_352_578 + 850_000);
    expect(rows.find((row) => row.id === "a")).toMatchObject({ paid: 8_514_580 });
    const transfers = settle(rows);
    expect(transfers.length).toBeLessThanOrEqual(3);
    expect(applied(Object.fromEntries(rows.map((row) => [row.id, row.balance])), transfers)).toBe(true);
  });
  it("counts a payment as settling, and not as a cost", () => {
    const all = [cost({ amount: 400_000, paidBy: "a" }), cost({ kind: "payment", amount: 100_000, paidBy: "b", split: { mode: "custom", amounts: { a: 100_000 } } })];
    const rows = standings(crew, all, "IDR");
    expect(rows.map((row) => row.balance)).toEqual([200_000, 0, -100_000, -100_000]);
    expect(spent(all, "IDR")).toBe(400_000);
  });
  it("finds fewer transfers than matching the largest with the largest", () => {
    // 3 pays 3 and 5 covers 4 and 1. Always taking the largest needs four transfers here.
    const rows = [["a", 5], ["b", 3], ["c", -4], ["d", -3], ["e", -1]].map(([id, balance]) => ({ id: id as string, balance: balance as number }));
    expect(settle(rows)).toHaveLength(3);
    const hard = [["a", 6], ["b", 5], ["c", -7], ["d", 3], ["e", -3], ["f", -4]].map(([id, balance]) => ({ id: id as string, balance: balance as number }));
    expect(settle(hard)).toHaveLength(4);
  });
  it("always settles everything, with the smallest number that a slow search finds", () => {
    let seed = 11;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    /** Tries every way to pay, one debt after another. Slow, and therefore a fair judge. */
    const least = (left: number[]): number => {
      const i = left.findIndex(Boolean);
      if (i < 0) return 0;
      let best = Infinity;
      for (let j = i + 1; j < left.length; j++) {
        if (left[i]! * left[j]! >= 0) continue;
        const next = [...left];
        next[j]! += left[i]!;
        next[i] = 0;
        best = Math.min(best, 1 + least(next));
      }
      return best;
    };
    for (let i = 0; i < 400; i++) {
      const count = 2 + random(6);
      const values = Array.from({ length: count }, () => random(13) - 6);
      values[0]! -= values.reduce((a, b) => a + b, 0);
      const rows = values.map((balance, j) => ({ id: String(j), balance }));
      const transfers = settle(rows);
      expect(applied(Object.fromEntries(rows.map((row) => [row.id, row.balance])), transfers)).toBe(true);
      expect(transfers).toHaveLength(least(values));
    }
  });
  it("copes with a large group, and with nothing to do", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ id: String(i), balance: i < 20 ? 1_000 + i : -1_000 - (39 - i) }));
    expect(applied(Object.fromEntries(rows.map((row) => [row.id, row.balance])), settle(rows))).toBe(true);
    const fifteen = Array.from({ length: 15 }, (_, i) => ({ id: String(i), balance: i < 14 ? (i + 1) * 997 : -104_685 }));
    const started = performance.now();
    expect(settle(fifteen)).toHaveLength(14);
    expect(performance.now() - started).toBeLessThan(500);
    expect(settle([])).toEqual([]);
    expect(settle([{ id: "a", balance: 0 }])).toEqual([]);
  });
});

describe("weights", () => {
  const limits = { cabin: 7_000, checked: 23_000, vest: 3_500 };
  const piece = (bag: "cabin" | "checked" | "vest" | "worn", grams: number | null, quantity = 1) => ({ bag, grams, quantity });
  it("adds up each bag for itself", () => {
    const all = [piece("cabin", 1_450, 2), piece("cabin", null), piece("checked", 800, 3), piece("worn", 900)];
    expect(load("cabin", all, limits)).toMatchObject({ grams: 2_900, pieces: 3, unknown: 1, state: "ok" });
    expect(load("worn", all, limits)).toMatchObject({ grams: 900, limit: null, state: "ok", share: 0 });
    expect(loads(all, limits).map(({ bag }) => bag)).toEqual(["cabin", "checked"]);
  });
  it("warns above 85 percent, and alarms only above the limit", () => {
    const at = (grams: number) => load("cabin", [piece("cabin", grams)], limits).state;
    expect([5_950, 5_951, 7_000, 7_001].map(at)).toEqual(["ok", "near", "near", "over"]);
    expect(load("checked", [piece("checked", 24_200)], limits)).toMatchObject({ excess: 1_200, state: "over" });
    expect([excessText(1_200), excessText(1_210), excessText(40), kilos(24_200), weightText(240), weightText(1_250), weightText(2_000)]).toEqual(["+1.2 kg", "+1.3 kg", "+40 g", "24.2 kg", "240 g", "1.25 kg", "2.0 kg"]);
  });
  it("reads weights with and without a unit", () => {
    expect(["250", "250 g", "1.2kg", "1,2 kg", "heavy", "-3", "999 kg"].map(readWeight)).toEqual([250, 250, 1_200, 1_200, null, null, null]);
  });
});
