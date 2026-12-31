import type { jsPDF as Document } from "jspdf";
import { countryOf } from "@/data/places";
import { KIND_NAMES } from "./booking";
import { money } from "./money";
import { settle, spent, standings } from "./settle";
import { slug, where } from "./summary";
import { dayText, daysOf, spanText, wall } from "./time";
import type { Everything, Trip } from "./types";
import { BAGS, excessText, kilos, load, WEIGHED, weightText } from "./weight";

/** The letters that the fonts inside every PDF reader know. Others are replaced by what comes closest. */
export const latin = (text: string): string =>
  text.replace(/→/g, "to").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...").replace(/\u00a0|\u202f/g, " ").replace(/[^\n\x20-\x7e\u00a1-\u00ff]/g, (letter) => letter.normalize("NFKD").replace(/[^\x20-\x7e]/g, "") || "?");

/** The whole trip on paper: for the pocket, for the parents, and for a phone without battery. */
export async function dossier(trip: Trip, data: Pick<Everything, "events" | "items" | "expenses" | "milestones">, now: number): Promise<{ pdf: Document; name: string }> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const [left, wide] = [16, 178];
  const [ink, blue, grey] = [[11, 21, 38], [3, 105, 161], [89, 107, 132]] as const;
  let y = 20;
  const colour = ([r, g, b]: readonly [number, number, number] | readonly number[]) => pdf.setTextColor(r!, g!, b!);
  const title = (text: string) => {
    if (y > 255) { pdf.addPage(); y = 20; }
    pdf.setFont("helvetica", "bold").setFontSize(14);
    colour(ink);
    pdf.text(latin(text), left, y);
    y += 4;
  };
  const table = (head: string[], body: string[][], widths: Record<number, number> = {}, right: number[] = []) => {
    autoTable(pdf, {
      startY: y, head: [head.map(latin)], body: body.map((row) => row.map(latin)), margin: { left, right: left, top: 18, bottom: 18 }, theme: "plain",
      styles: { font: "helvetica", fontSize: 9.5, cellPadding: { top: 1.8, bottom: 1.8, left: 0, right: 3 }, textColor: [...ink], lineColor: [214, 222, 233], lineWidth: { bottom: 0.2 }, overflow: "linebreak" },
      headStyles: { fontStyle: "bold", textColor: [...grey], fontSize: 8.5 },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { ...(widths[i] ? { cellWidth: widths[i] } : {}), ...(right.includes(i) ? { halign: "right" as const } : {}) }])),
      didParseCell: ({ section, column, cell }) => { if (section === "head" && right.includes(column.index)) cell.styles.halign = "right"; },
    });
    y = ((pdf as Document & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 11;
  };

  pdf.setFont("helvetica", "bold").setFontSize(22);
  colour(ink);
  const lines = pdf.splitTextToSize(latin(trip.name), wide) as string[];
  pdf.text(lines, left, y);
  y += lines.length * 9;
  pdf.setFont("courier", "bold").setFontSize(16);
  colour(blue);
  pdf.text(`${trip.home.code} > ${trip.dest.code}`, left, y);
  pdf.setFont("helvetica", "normal").setFontSize(10.5);
  colour(grey);
  pdf.text(latin(`${spanText(trip.start, trip.end)}, ${where(trip)}. ${trip.members.map(({ name }) => name).join(", ")}`), left + 42, y);
  y += 12;

  const country = countryOf(trip.dest);
  if (country) {
    title(`Emergency numbers, ${country.name}`);
    table(["Number", "For"], country.numbers.map(({ number, name }) => [number, name]), { 0: 30 });
  }
  const events = [...data.events].sort((a, b) => `${a.date}${a.time ?? ""}`.localeCompare(`${b.date}${b.time ?? ""}`));
  const days = daysOf(trip.start, trip.end);
  if (events.length) {
    title("Itinerary");
    let last = "";
    table(["Day", "Time", "What", "Where", "Code, seat"], events.map((event) => {
      const day = event.date === last ? "" : `${days.includes(event.date) ? `Day ${days.indexOf(event.date) + 1}\n` : ""}${dayText(event.date)}`;
      last = event.date;
      const route = event.from && event.to ? `${event.from.code || event.from.name} to ${event.to.code || event.to.name}` : "";
      return [day, [event.time ?? "", event.endTime ? `to ${event.endTime}${event.endDate && event.endDate !== event.date ? ` (${dayText(event.endDate)})` : ""}` : ""].filter(Boolean).join("\n"), [`${event.title}`, [KIND_NAMES[event.kind], event.pass.carrier, event.pass.number].filter(Boolean).join(", "), event.note].filter(Boolean).join("\n"), [route, event.place].filter(Boolean).join("\n"), [event.pass.ref, event.pass.seat && `Seat ${event.pass.seat}`, event.pass.gate && `Gate ${event.pass.gate}`].filter(Boolean).join("\n")];
    }), { 0: 17, 1: 25, 3: 45, 4: 31 });
  }
  if (data.milestones.length) {
    title("Before you leave");
    table(["When", "What", "Done"], [...data.milestones].sort((a, b) => b.days - a.days || a.order - b.order).map((step) => [`H-${step.days}`, step.title, step.done ? "Yes" : ""]), { 0: 17, 2: 17 });
  }
  if (data.items.length) {
    title("Bags");
    table(["Bag", "Weight", "Limit", ""], WEIGHED.map((bag) => load(bag, data.items, trip.limits)).filter(({ pieces }) => pieces).map((one) => [BAGS.find(({ id }) => id === one.bag)!.name, kilos(one.grams), kilos(one.limit!), one.state === "over" ? `Overweight ${excessText(one.excess)}` : `${weightText(one.limit! - one.grams)} left`]));
    y -= 5;
    table(["Packed", "What", "Bag", "Weight"], [...data.items].sort((a, b) => a.order - b.order).map((item) => [item.packed ? "[x]" : "[  ]", `${item.name}${item.quantity > 1 ? ` x${item.quantity}` : ""}${item.must ? " (mandatory)" : ""}`, BAGS.find(({ id }) => id === item.bag)!.short, item.grams === null ? "" : weightText(item.grams * item.quantity)]), { 0: 17, 2: 24, 3: 24 }, [3]);
  }
  if (data.expenses.length) {
    const name = (id: string) => trip.members.find((member) => member.id === id)?.name ?? "";
    title(`Expenses, ${money(spent(data.expenses, trip.base), trip.base)} in total`);
    table(["Date", "What", "Paid by", "Amount"], [...data.expenses].sort((a, b) => a.date.localeCompare(b.date)).map((row) => [dayText(row.date), row.kind === "payment" ? `Payment to ${name(Object.keys(row.split.mode === "custom" ? row.split.amounts : {})[0] ?? "")}` : row.title, name(row.paidBy), money(row.amount, row.currency)]), { 0: 20, 2: 34, 3: 38 }, [3]);
    const rows = standings(trip.members, data.expenses, trip.base);
    if (trip.members.length > 1) {
      const transfers = settle(rows);
      // Both tables answer one question, so they stay on one page when they fit on one.
      const needed = 30 + (rows.length + Math.max(1, transfers.length)) * 7.5;
      if (y + needed > 279 && needed < 255) { pdf.addPage(); y = 20; }
      title("Who owes whom");
      table(["Person", "Paid", "Part", "Balance"], rows.map((row) => [name(row.id), money(row.paid, trip.base), money(row.owes, trip.base), `${row.balance > 0 ? "+" : ""}${money(row.balance, trip.base)}`]), {}, [1, 2, 3]);
      y -= 5;
      table(["Transfers"], transfers.length ? transfers.map(({ from, to, amount }) => [`${name(from)} to ${name(to)}: ${money(amount, trip.base)}`]) : [["Everything is settled"]]);
    }
  }
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page).setFont("helvetica", "normal").setFontSize(8.5);
    colour(grey);
    pdf.text(latin(`${trip.sample ? "Sample trip, not a real booking. " : ""}Deceng Trip, ${dayText(wall(now, trip.home.zone).day, "full")}`), left, 288);
    pdf.text(`${page} / ${pages}`, left + wide, 288, { align: "right" });
  }
  pdf.setProperties({ title: latin(trip.name), creator: "Deceng Trip" });
  return { pdf, name: `${slug(trip.name)}.pdf` };
}
