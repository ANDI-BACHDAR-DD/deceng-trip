import { CURRENCIES, type Currency } from "./types";

/** Digits behind the point. Nobody pays with fractions of a rupiah or a yen. */
export const DIGITS: Record<Currency, number> = { IDR: 0, CHF: 2, EUR: 2, USD: 2, SGD: 2, JPY: 0 };
export const isCurrency = (value: unknown): value is Currency => (CURRENCIES as readonly unknown[]).includes(value);

const rupiah = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const others = [0, 2].map((digits) => new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }));
/** Rp 420.000 in the way it is written in Indonesia, CHF 1,245.50 in the way the rest is. Takes the smallest unit. */
export function money(minor: number, currency: Currency): string {
  const size = Math.abs(minor) / 10 ** DIGITS[currency];
  const text = currency === "IDR" ? `Rp ${rupiah.format(size)}` : `${currency} ${others[DIGITS[currency] ? 1 : 0]!.format(size)}`;
  return minor < 0 ? `-${text}` : text;
}
/** Rp 8,4 jt, CHF 1,854 and CHF 12.5k, for places where only the size matters. */
export function moneyShort(minor: number, currency: Currency): string {
  const size = minor / 10 ** DIGITS[currency];
  if (currency === "IDR" && size >= 1_000_000) return `Rp ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(size / 1_000_000)} jt`;
  if (currency === "IDR") return money(minor, currency);
  if (size >= 100_000) return `${currency} ${(size / 1_000).toFixed(1)}k`;
  if (size >= 1_000) return `${currency} ${others[0]!.format(size)}`;
  return money(minor, currency);
}

/**
 * Reads an amount the way people type it: 420.000, 1,245.50, 45,5, 75rb, 1,2jt. A single separator with three digits
 * behind it groups thousands, except where the currency has cents and the number would then be absurdly short.
 */
export function readAmount(text: string, currency: Currency): number | null {
  const found = /^(?:rp\.?|idr|chf|eur|usd|sgd|jpy|[€$¥])?\s*([\d.,'\u2019\s]+?)\s*(rb|ribu|k|jt|juta)?\s*(?:,-|\.-|idr|chf|eur|usd|sgd|jpy|[€¥])?$/i.exec(text.trim());
  if (!found) return null;
  const factor = /^(jt|juta)$/i.test(found[2] ?? "") ? 1_000_000 : found[2] ? 1_000 : 1;
  let digits = found[1]!.replace(/[\s'\u2019]/g, "");
  const marks = digits.match(/[.,]/g) ?? [];
  const last = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
  const behind = digits.length - last - 1;
  const mixed = new Set(marks).size === 2;
  // 1.245,50 has its point last. 420.000 has none.
  const point = marks.length > 0 && (mixed || (marks.length === 1 && (behind !== 3 || factor > 1)));
  digits = point ? `${digits.slice(0, last).replace(/[.,]/g, "")}.${digits.slice(last + 1)}` : digits.replace(/[.,]/g, "");
  const value = Number(digits) * factor;
  if (!digits || !Number.isFinite(value) || value < 0) return null;
  const minor = Math.round(value * 10 ** DIGITS[currency]);
  return minor <= Number.MAX_SAFE_INTEGER / 1_000 ? minor : null;
}
/** What stands in a box when somebody changes an amount again. */
export const amountInput = (minor: number, currency: Currency): string => (minor / 10 ** DIGITS[currency]).toFixed(DIGITS[currency]);

/**
 * Cuts a whole number into whole parts by weight. The parts always add up to the total, because the few units that
 * rounding leaves over go to those who lost most by it.
 */
export function allocate(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!weights.length) return [];
  if (sum <= 0) return allocate(total, weights.map(() => 1));
  if (total < 0) return allocate(-total, weights).map((part) => (part ? -part : 0));
  const exact = weights.map((weight) => (total * weight) / sum);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((value, i) => ({ i, lost: value - Math.floor(value) })).sort((a, b) => b.lost - a.lost || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    if (weights[i]! <= 0) continue;
    parts[i]!++;
    left--;
  }
  return parts;
}
