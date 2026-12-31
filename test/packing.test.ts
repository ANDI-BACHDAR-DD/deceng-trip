import { describe, expect, it } from "vitest";
import { PRESETS } from "@/data/presets";
import { rinjani, zurich } from "@/data/samples";
import { fromPreset, grouped, readItem, relief, wrongInHold } from "@/lib/packing";
import type { PackItem } from "@/lib/types";
import { DEFAULT_LIMITS, load } from "@/lib/weight";

const piece = (name: string, bag: PackItem["bag"], grams: number | null, part: Partial<PackItem> = {}): PackItem => ({ id: name, tripId: "t", updatedAt: 0, name, category: "", bag, grams, quantity: 1, packed: false, must: false, order: 0, ...part });

describe("presets", () => {
  it("add what is missing, and nothing twice", () => {
    const first = fromPreset("race", []);
    expect(first).toHaveLength(PRESETS[0]!.items.length);
    expect(fromPreset("race", first)).toEqual([]);
    const some = fromPreset("race", [{ name: " whistle ", order: 40 }]);
    expect(some).toHaveLength(first.length - 1);
    expect(some[0]!.order).toBe(41);
  });
  it("hold everything that the rules of the race ask for", () => {
    const must = fromPreset("race", []).filter((item) => item.must).map((item) => item.name).join(" ");
    for (const word of ["vest", "Water", "Headlamp", "Second lamp", "Spare battery", "Waterproof jacket", "Emergency blanket", "Whistle", "Cup", "First aid", "Gels"]) expect(must).toContain(word);
  });
  it("stay within the usual limits by themselves", () => {
    for (const { id } of PRESETS) for (const bag of ["cabin", "checked", "vest"] as const) expect([id, bag, load(bag, fromPreset(id, []), DEFAULT_LIMITS).state]).not.toContain("over");
  });
});

describe("quick entry", () => {
  it("finds weight and number in any order", () => {
    expect(["Socks 55 g x4", "2x towel 0,4 kg", "Rain jacket", "Camera 1.2kg", "T-shirt x3", "3 x 100 g chocolate", "iPhone 15", "x2"].map(readItem)).toEqual([
      { name: "Socks", grams: 55, quantity: 4 }, { name: "towel", grams: 400, quantity: 2 }, { name: "Rain jacket", grams: null, quantity: 1 }, { name: "Camera", grams: 1_200, quantity: 1 },
      { name: "T-shirt", grams: null, quantity: 3 }, { name: "chocolate", grams: 100, quantity: 3 }, { name: "iPhone 15", grams: null, quantity: 1 }, null,
    ]);
  });
});

describe("a bag that is too heavy", () => {
  it("gets one suggestion that solves it", () => {
    const { items, trips } = zurich("2026-12-31", 1);
    const { limits } = trips[0]!;
    const found = relief("checked", items, limits)!;
    expect(found.to).toBe("cabin");
    const moved = items.map((item) => (item.id === found.item.id ? { ...item, bag: found.to! } : item));
    expect(load("checked", moved, limits).state).not.toBe("over");
    expect(load("cabin", moved, limits).state).not.toBe("over");
    expect(relief("cabin", items, limits)).toBeNull();
  });
  it("never sends liquids to the cabin or power banks to the hold", () => {
    const limits = { cabin: 7_000, checked: 23_000, vest: 3_500 };
    expect(relief("checked", [piece("Shampoo", "checked", 24_000), piece("Book", "cabin", 100)], limits)).toMatchObject({ to: null });
    expect(relief("cabin", [piece("Power bank", "cabin", 7_100), piece("Shirt", "checked", 100)], limits)).toMatchObject({ to: null });
    expect(relief("cabin", [piece("Passport", "cabin", 8_000, { must: true })], limits)).toBeNull();
  });
  it("finds a power bank in the wrong bag", () => {
    expect(wrongInHold([piece("Powerbank 20.000 mAh", "checked", 350), piece("Power bank", "cabin", 350), piece("Shirt", "checked", 200)]).map(({ name }) => name)).toEqual(["Powerbank 20.000 mAh"]);
    for (const data of [zurich("2026-12-31", 1), rinjani("2026-12-31", 1)]) expect(wrongInHold(data.items)).toEqual([]);
  });
});

it("groups by bag in a fixed order, and by category in the order of the list", () => {
  const items = [piece("a", "worn", 1, { category: "X", order: 2 }), piece("b", "cabin", 1, { category: "Y", order: 1 }), piece("c", "cabin", 1, { category: "X", order: 0 })];
  expect(grouped(items, "bag").map(({ key, items: own }) => [key, own.map(({ name }) => name).join("")])).toEqual([["cabin", "cb"], ["worn", "a"]]);
  expect(grouped(items, "category").map(({ key }) => key)).toEqual(["X", "Y"]);
});
