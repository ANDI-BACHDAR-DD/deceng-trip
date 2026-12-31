import { DIGITS, isCurrency } from "./money";
import { CURRENCIES, type Currency, type Day } from "./types";

/** How much of each currency one euro buys, the way the European Central Bank publishes it. */
export type Rates = { day: Day; perEuro: Record<Currency, number>; /** Typed in by hand. */ own: boolean };

/** Comes with the app, so that the converter works before the first connection. */
export const SHIPPED: Rates = { day: "2026-12-30", perEuro: { EUR: 1, USD: 1.0597, CHF: 0.921, SGD: 1.38, JPY: 172.23, IDR: 19_604.82 }, own: false };
export const RATES_SOURCE = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html";

/** What one unit of a currency is worth in another one. */
export const rateOf = (rates: Rates, from: Currency, to: Currency): number => (from === to ? 1 : rates.perEuro[to] / rates.perEuro[from]);

/** Changes an amount in smallest units into the smallest units of another currency. */
export const exchange = (minor: number, from: Currency, to: Currency, rate: number): number => Math.round((minor / 10 ** DIGITS[from]) * rate * 10 ** DIGITS[to]);

/** 21,286 or 0.0470: four digits that matter. */
export const rateText = (rate: number): string => (rate >= 1_000 ? Math.round(rate).toLocaleString("en-US") : rate.toPrecision(rate >= 1 ? 5 : 4));

/** Reads the daily file of the European Central Bank. Null unless every currency of the app is in it with a believable value. */
export function readEcb(xml: string): Rates | null {
  const day = /<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  const perEuro: Partial<Record<Currency, number>> = { EUR: 1 };
  for (const [, code, value] of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) if (isCurrency(code)) perEuro[code] = Number(value);
  const rates = { day: day ?? "", perEuro, own: false };
  return isRates(rates) ? rates : null;
}

/** A stored or received set of rates. One that is ten times off from what the app came with is a mistake, and not a crisis. */
export function isRates(value: unknown): value is Rates {
  if (typeof value !== "object" || value === null) return false;
  const { day, perEuro, own } = value as Partial<Rates>;
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || typeof own !== "boolean" || typeof perEuro !== "object" || perEuro === null) return false;
  return CURRENCIES.every((code) => {
    const rate = perEuro[code];
    return typeof rate === "number" && rate > SHIPPED.perEuro[code] / 10 && rate < SHIPPED.perEuro[code] * 10;
  });
}
