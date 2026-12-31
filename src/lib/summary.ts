import { countryOf } from "@/data/places";
import { money } from "./money";
import { inBase, settle, shares, spent, standings } from "./settle";
import type { Expense, Trip } from "./types";

export type Tongue = "id" | "en";
const WORDS = {
  id: { total: "Total pengeluaran", people: "orang", paid: "Sudah dibayar", each: "Yang dibayar dan bagian masing-masing", share: "bagian", transfers: "Transfer yang perlu dilakukan", settled: "Semua sudah lunas", rate: "Kurs", made: "Dibuat dengan Deceng Trip" },
  en: { total: "Total spent", people: "people", paid: "Already paid back", each: "What each one paid, and their part", share: "part", transfers: "Transfers to make", settled: "Everything is settled", rate: "Rates", made: "Made with Deceng Trip" },
} as const;
/** WhatsApp reads stars and underscores in a name as bold and italics. */
const plain = (text: string) => text.replace(/[*_~`]/g, "").trim();

/** The settlement as a message for the group. Stars make a line bold in WhatsApp. */
export function whatsapp(trip: Trip, expenses: readonly Expense[], tongue: Tongue): string {
  const words = WORDS[tongue];
  const { members, base } = trip;
  const name = (id: string) => plain(members.find((member) => member.id === id)?.name ?? "?");
  const rows = standings(members, expenses, base);
  const transfers = settle(rows);
  const foreign = [...new Map(expenses.filter((row) => row.currency !== base).map((row) => [row.currency, row.rate])).entries()];
  return [
    `*${plain(trip.name)}*`,
    `${new Intl.DateTimeFormat(tongue === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).formatRange(Date.parse(trip.start), Date.parse(trip.end))}, ${members.length} ${words.people}`,
    `${words.total}: *${money(spent(expenses, base), base)}*`,
    "",
    `*${words.transfers}*`,
    ...(transfers.length ? transfers.map(({ from, to, amount }) => `${name(from)} → ${name(to)}: *${money(amount, base)}*`) : [`${words.settled} ✅`]),
    "",
    `${words.each}:`,
    ...rows.map((row) => `• ${name(row.id)}: ${money(row.paid, base)}, ${words.share} ${money(row.owes, base)}`),
    ...(foreign.length ? ["", `${words.rate}: ${foreign.map(([currency, rate]) => `1 ${currency} = ${money(Math.round(rate * (base === "IDR" || base === "JPY" ? 1 : 100)), base)}`).join(", ")}`] : []),
    "",
    `_${words.made}_`,
  ].join("\n");
}
export const whatsappLink = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** Every expense as a row for a spreadsheet, in the notation that Excel and Google Sheets both open. */
export function csv(trip: Trip, expenses: readonly Expense[]): string {
  const cell = (value: string | number) => {
    const text = String(value);
    // A name that starts like a formula must not become one.
    const safe = typeof value === "string" && /^[=+\-@\t]/.test(text) ? `'${text}` : text;
    return /[",\n;]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const unit = (minor: number, currency: string) => minor / (currency === "IDR" || currency === "JPY" ? 1 : 100);
  const head = ["Date", "Type", "What", "Category", "Paid by", "Currency", "Amount", `Rate to ${trip.base}`, `Amount in ${trip.base}`, ...trip.members.map((member) => `${member.name} (own currency)`)];
  const rows = [...expenses].sort((a, b) => a.date.localeCompare(b.date)).map((row) => {
    const parts = shares(row, trip.members);
    return [row.date, row.kind, row.title, row.category, trip.members.find(({ id }) => id === row.paidBy)?.name ?? "", row.currency, unit(row.amount, row.currency), row.rate, unit(inBase(row, trip.base), trip.base), ...trip.members.map(({ id }) => unit(parts[id]!, row.currency))];
  });
  return [head, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
export const slug = (text: string): string => text.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 50).toLowerCase() || "trip";
export const where = (trip: Trip): string => [trip.dest.city, countryOf(trip.dest)?.name].filter(Boolean).join(", ");
