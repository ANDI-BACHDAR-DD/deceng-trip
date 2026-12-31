import { PRESETS, type PresetId } from "@/data/presets";
import type { Bag, PackItem, Trip } from "./types";
import { BAGS, load, readWeight, WEIGHED } from "./weight";

export type NewItem = Omit<PackItem, "id" | "tripId" | "updatedAt">;
const same = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

/** The things of a preset that are not on the list yet. Adding a preset twice therefore changes nothing. */
export function fromPreset(id: PresetId, have: readonly Pick<PackItem, "name" | "order">[]): NewItem[] {
  const names = new Set(have.map((item) => same(item.name)));
  const first = have.reduce((most, item) => Math.max(most, item.order + 1), 0);
  return PRESETS.find((preset) => preset.id === id)!.items.filter((item) => !names.has(same(item.name))).map((item, i) => ({ name: item.name, category: item.category, bag: item.bag, grams: item.grams, quantity: item.quantity ?? 1, must: item.must ?? false, packed: false, order: first + i }));
}

/** Reads "Socks 55 g x4" or "2x towel 0,4 kg" the way somebody types it in a hurry. */
export function readItem(text: string): { name: string; grams: number | null; quantity: number } | null {
  let rest = ` ${text.trim()} `;
  let grams: number | null = null;
  let quantity = 1;
  const weight = /\s(\d+(?:[.,]\d+)?\s*(?:kg|kilo|gram|gr|g))(?=\s)/i.exec(rest);
  if (weight) {
    grams = readWeight(weight[1]!);
    if (grams !== null) rest = rest.replace(weight[0], " ");
  }
  const count = /\s(?:(\d{1,2})\s*[x×]|[x×]\s*(\d{1,2}))(?=\s)/i.exec(rest);
  if (count) {
    quantity = Math.max(1, Number(count[1] ?? count[2]));
    rest = rest.replace(count[0], " ");
  }
  const name = rest.replace(/\s+/g, " ").trim().slice(0, 80);
  return name ? { name, grams, quantity } : null;
}

const LITHIUM = /power\s?bank|batter(?:y|ies)|baterai|lithium|vape|e-cig/i;
/** Power banks and loose batteries may not fly in the hold. The airline takes them out, or the whole bag stays behind. */
export const wrongInHold = (items: readonly PackItem[]): PackItem[] => items.filter((item) => item.bag === "checked" && LITHIUM.test(item.name));
/** What a security check would take out of a cabin bag. */
const HOLD_ONLY = /toiletries|sunscreen|spray|shampoo|liquid|sambal|sauce|knife|scissors|pisau|poles?\b|gas\b|the suitcase|empty bag/i;

export type Relief = { item: PackItem; to: Bag | null; left: number };
/**
 * One thing that brings a bag back under its limit, and where it could go instead. The lightest that is enough, so that
 * little has to be moved. Null for `to` means that no other bag has room, and it stays at home.
 */
export function relief(bag: Bag, items: readonly PackItem[], limits: Trip["limits"]): Relief | null {
  const { excess } = load(bag, items, limits);
  if (!excess) return null;
  const enough = items.filter((item) => item.bag === bag && !item.must && (item.grams ?? 0) > 0 && !/suitcase|empty bag/i.test(item.name)).map((item) => ({ item, one: item.grams!, all: item.grams! * item.quantity })).filter(({ all }) => all >= excess).sort((a, b) => a.all - b.all);
  // A running vest is no place for luggage, and nothing is moved into a bag that is not in use.
  const others = WEIGHED.filter((other) => other !== bag && other !== "vest").map((other) => ({ other, now: load(other, items, limits) })).filter(({ now }) => now.pieces > 0);
  for (const { item, all } of enough) {
    for (const { other, now } of others) if (now.limit! - now.grams >= all && !(other === "cabin" && HOLD_ONLY.test(item.name)) && !(other === "checked" && LITHIUM.test(item.name))) return { item, to: other, left: now.limit! - now.grams - all };
  }
  return enough[0] ? { item: enough[0].item, to: null, left: 0 } : null;
}

export type Grouping = "bag" | "category";
export type Group = { key: string; name: string; items: PackItem[] };
export function grouped(items: readonly PackItem[], by: Grouping): Group[] {
  const sorted = [...items].sort((a, b) => a.order - b.order);
  if (by === "bag") return BAGS.map(({ id, name }) => ({ key: id, name, items: sorted.filter((item) => item.bag === id) })).filter((group) => group.items.length);
  const names = [...new Set(sorted.map((item) => item.category))];
  return names.map((name) => ({ key: name, name: name || "Other", items: sorted.filter((item) => item.category === name) }));
}
