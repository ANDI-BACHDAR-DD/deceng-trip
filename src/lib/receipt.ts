import { findDates } from "./booking";
import { isCurrency, readAmount } from "./money";
import type { Currency, Day } from "./types";

export type Receipt = { title: string; date: Day | null; currency: Currency; items: { name: string; amount: number }[]; total: number };

const SUM = /^\W*(?:grand\s*)?(?:total|jumlah|summe|bayar|amount\s*due|zu\s*zahlen|tagihan)\b/i;
const NOT_FOOD = /sub\s*-?total|tax|pajak|ppn|pb\s?1|service|servis|layanan|mwst|vat|rounding|pembulatan|disc|diskon|promo|voucher|cash|tunai|kembali|change|card|kartu|debit|credit|visa|master|qris|gopay|ovo|dana|table|meja|kasir|cashier|guest|pax|tel|phone|invoice|receipt|order|no\.|npwp/i;

/**
 * Reads the text of a receipt that somebody pastes or types, one line for each thing. Works without a connection.
 * Lines with a price become items, except tax, service and payment. What the items don't add up to is shared by what each one had.
 */
export function readReceipt(raw: string, fallback: Currency, start: Day): Receipt | null {
  const lines = raw.replace(/\r/g, "").split("\n").map((line) => line.replace(/[\t\u00a0]/g, " ").trim()).filter(Boolean).slice(0, 200);
  const named = /\b(CHF|EUR|USD|SGD|JPY|IDR)\b/i.exec(raw)?.[1]?.toUpperCase() ?? (/\bRp\b|\bPB\s?1\b/i.test(raw) ? "IDR" : /€/.test(raw) ? "EUR" : null);
  // 85.000 without a currency and without a single price in cents is rupiah, whatever was chosen before.
  const rupiah = !named && /\s\d{1,3}(?:\.\d{3})+\s*$/m.test(raw) && !/\d[.,]\d{2}\s*$/m.test(raw);
  const currency = isCurrency(named) ? named : rupiah ? "IDR" : fallback;
  const items: Receipt["items"] = [];
  let total: number | null = null;
  let sub: number | null = null;
  for (const line of lines) {
    const priced = /^(.*?)[\s.:]*((?:Rp\.?\s*|CHF\s*|EUR\s*|USD\s*|SGD\s*|JPY\s*|[€$¥]\s*)?\d[\d.,'’]*(?:\s*(?:rb|k))?)\s*(?:CHF|EUR|USD|SGD|IDR|JPY|€|,-)?$/i.exec(line);
    if (!priced) continue;
    const amount = readAmount(priced[2]!, currency);
    const name = priced[1]!.replace(/\s*(?:@|x)\s*[\d.,]+\s*$/i, "").trim();
    if (amount === null || !amount || !/\p{L}{2}/u.test(name)) continue;
    if (/sub\s*-?total/i.test(name)) sub = amount;
    else if (SUM.test(name)) total = Math.max(total ?? 0, amount);
    else if (!NOT_FOOD.test(name) && !findDates(line, { start, home: "UTC", dest: "UTC" }).length) items.push({ name: name.slice(0, 80), amount });
  }
  if (!items.length && total === null) return null;
  const sum = items.reduce((all, item) => all + item.amount, 0);
  const first = lines.find((line) => /\p{L}{3}/u.test(line) && !/\d{3}/.test(line)) ?? "";
  return { title: first.slice(0, 60), date: findDates(raw, { start, home: "UTC", dest: "UTC" })[0]?.value ?? null, currency, items, total: total ?? sub ?? sum };
}
