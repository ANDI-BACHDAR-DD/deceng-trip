import type { Bag, PackItem, Trip, WeighedBag } from "./types";

export const BAGS: readonly { id: Bag; name: string; short: string }[] = [
  { id: "cabin", name: "Cabin bag", short: "Cabin" },
  { id: "checked", name: "Checked bag", short: "Checked" },
  { id: "vest", name: "Running vest", short: "Vest" },
  { id: "worn", name: "On you", short: "On you" },
];
export const WEIGHED: readonly WeighedBag[] = ["cabin", "checked", "vest"];
export const DEFAULT_LIMITS: Record<WeighedBag, number> = { cabin: 7_000, checked: 23_000, vest: 3_500 };
/** From here on a scale at the airport that is slightly off can already cost money. */
export const NEAR = 0.85;

export type Load = {
  bag: Bag;
  grams: number;
  limit: number | null;
  /** 1 is full. It goes on above that. */
  share: number;
  state: "ok" | "near" | "over";
  /** Grams above the limit. */
  excess: number;
  pieces: number;
  /** Things that nobody has weighed. The sum is too low as long as there are any. */
  unknown: number;
};

type Weighable = Pick<PackItem, "bag" | "grams" | "quantity">;
export function load(bag: Bag, items: readonly Weighable[], limits: Trip["limits"]): Load {
  const inside = items.filter((item) => item.bag === bag);
  const grams = inside.reduce((sum, item) => sum + (item.grams ?? 0) * item.quantity, 0);
  const limit = bag === "worn" ? null : limits[bag];
  const share = limit ? grams / limit : 0;
  return {
    bag,
    grams,
    limit,
    share,
    // Exactly at the limit is allowed.
    state: limit === null ? "ok" : grams > limit ? "over" : share > NEAR ? "near" : "ok",
    excess: limit === null ? 0 : Math.max(0, grams - limit),
    pieces: inside.reduce((sum, item) => sum + item.quantity, 0),
    unknown: inside.filter((item) => item.grams === null).length,
  };
}
/** The bags that matter for a trip: those with something in them. */
export const loads = (items: readonly Weighable[], limits: Trip["limits"]): Load[] => WEIGHED.map((bag) => load(bag, items, limits)).filter(({ pieces }) => pieces > 0);
export const worst = (all: readonly Load[]): Load | null => all.reduce<Load | null>((most, one) => (!most || one.share > most.share ? one : most), null);

/** 5.8 kg. Next to a limit, `excessText` says what this rounds away. */
export const kilos = (grams: number, digits = 1): string => `${(grams / 1_000).toFixed(digits)} kg`;
export const weightText = (grams: number): string => (grams < 1_000 ? `${Math.round(grams)} g` : kilos(grams, grams % 100 ? 2 : 1));
export const excessText = (grams: number): string => `+${grams < 100 ? `${Math.ceil(grams)} g` : `${(Math.ceil(grams / 100) / 10).toFixed(1)} kg`}`;

/** Reads 250, 250 g, 1.2kg or 1,2 kg. A bare number means grams. */
export function readWeight(text: string): number | null {
  const found = /^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gram|kilo)?$/i.exec(text.trim());
  if (!found) return null;
  const grams = Number(found[1]!.replace(",", ".")) * (/^k/i.test(found[2] ?? "") ? 1_000 : 1);
  return grams <= 200_000 ? Math.round(grams) : null;
}
