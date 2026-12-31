"use client";

import { ArrowRight, Check, Copy, FileDown, HandCoins, MessageCircle, Plus, Sheet as Table } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { copyText } from "@/components/ui/copy";
import { Meter } from "@/components/ui/meter";
import { Segmented } from "@/components/ui/segmented";
import { useToday } from "@/hooks/use-trip";
import { save } from "@/lib/download";
import { money } from "@/lib/money";
import { inBase, settle, spent, standings, type Transfer } from "@/lib/settle";
import { csv, slug, whatsapp, whatsappLink, type Tongue } from "@/lib/summary";
import { dayText, daysBetween } from "@/lib/time";
import type { Expense, Trip } from "@/lib/types";
import { cn, SPRING } from "@/lib/utils";
import { newId, ofTrip, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { ExpenseSheet } from "./expense-sheet";
import { CATEGORY, initials } from "./icons";

function Total({ trip, all }: { trip: Trip; all: readonly Expense[] }) {
  const total = spent(all, trip.base);
  const share = trip.budget ? total / trip.budget : 0;
  const days = daysBetween(trip.start, trip.end) + 1;
  return (
    <section aria-label="Total" className="glass rounded-3xl p-6">
      <p className="text-[13px] font-semibold text-muted">Spent by {trip.members.length === 1 ? "you" : `all ${trip.members.length}`}</p>
      <p className="figures mt-1.5 text-[34px] font-extrabold [overflow-wrap:anywhere] lg:text-[40px]" data-testid="total" style={{ lineHeight: 1.05 }}>{money(total, trip.base)}</p>
      {trip.budget ? <><Meter share={share} tone={share > 1 ? "rose" : share > 0.85 ? "amber" : "sky"} label="Share of the budget" className="mt-4 h-2.5" /><p className={cn("mt-2.5 text-[14px] font-semibold", share > 1 ? "text-rose-ink" : "text-muted")}>{share > 1 ? `${money(total - trip.budget, trip.base)} over the budget` : `${money(trip.budget - total, trip.base)} of ${money(trip.budget, trip.base)} left`}</p></> : null}
      <p className="mt-1 text-[14px] text-muted">{money(Math.round(total / trip.members.length / days), trip.base)} per person and day</p>
    </section>
  );
}

function Settlement({ trip, all }: { trip: Trip; all: readonly Expense[] }) {
  const { put, drop } = useTrips();
  const say = useUi((state) => state.say);
  const today = useToday();
  const [tongue, setTongue] = useState<Tongue>("id");
  const rows = useMemo(() => standings(trip.members, all, trip.base), [trip, all]);
  const transfers = useMemo(() => settle(rows), [rows]);
  const name = (id: string) => trip.members.find((member) => member.id === id)?.name ?? "";
  const names = trip.members.map((member) => member.name);
  const most = Math.max(1, ...rows.map((row) => Math.abs(row.balance)));
  const text = whatsapp(trip, all, tongue);
  function paid({ from, to, amount }: Transfer) {
    const id = newId();
    put("expenses", [{ id, tripId: trip.id, kind: "payment", title: `${name(from)} paid ${name(to)}`, category: "other", date: today, amount, currency: trip.base, rate: 1, paidBy: from, split: { mode: "custom", amounts: { [to]: amount } } }]);
    say("Marked as paid", () => drop("expenses", [id]));
  }
  return (
    <section aria-labelledby="settle" className="glass rounded-3xl p-6">
      <h2 id="settle" className="text-[20px] font-extrabold">{transfers.length ? "Settle up" : all.length ? "Everybody is even" : "Nothing to settle"}</h2>
      {transfers.length ? <p className="mt-1 text-[14px] leading-relaxed text-muted">{transfers.length === 1 ? "One transfer is" : `${transfers.length} transfers are`} enough for all {all.length} entries.{trip.members.length <= 15 ? " Fewer are not possible." : ""}</p> : null}
      <ul className="mt-4 space-y-2.5" data-testid="transfers">
        <AnimatePresence initial={false}>
          {transfers.map((transfer) => (
            <motion.li key={`${transfer.from}-${transfer.to}`} layout exit={{ opacity: 0, scale: 0.96 }} transition={SPRING} className="rounded-2xl border border-line bg-well p-4">
              <div className="flex items-center gap-2 text-[16px] font-bold"><span className="min-w-0 truncate">{name(transfer.from)}</span><ArrowRight className="size-[18px] shrink-0 text-sky-ink" aria-label="pays" /><span className="min-w-0 truncate">{name(transfer.to)}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-2"><span className="figures text-[19px] font-extrabold text-rose-ink">{money(transfer.amount, trip.base)}</span><Button size="sm" onClick={() => paid(transfer)}><Check />Paid</Button></div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {all.length ? (
        <>
          <ul className="mt-5 space-y-3 border-t border-line pt-5">
            {rows.map((row) => (
              <li key={row.id} className="grid grid-cols-[34px_1fr] items-center gap-3">
                <span className="grid size-[34px] place-items-center rounded-full bg-well text-[13px] font-extrabold ring-1 ring-line" aria-hidden="true">{initials(name(row.id), names)}</span>
                <div className="min-w-0"><div className="flex items-baseline justify-between gap-2"><span className="truncate text-[14.5px] font-bold">{name(row.id)}</span><span className={cn("figures shrink-0 text-[14.5px] font-bold", row.balance > 0 ? "text-mint-ink" : row.balance < 0 ? "text-rose-ink" : "text-muted")}>{row.balance > 0 ? "+" : ""}{money(row.balance, trip.base)}</span></div>
                  <div className="mt-1.5 grid grid-cols-2" aria-hidden="true"><span className="flex h-1.5 justify-end overflow-hidden rounded-l-full bg-line"><span className="h-full rounded-l-full bg-rose" style={{ width: `${row.balance < 0 ? (-row.balance / most) * 100 : 0}%` }} /></span><span className="h-1.5 overflow-hidden rounded-r-full bg-line"><span className="block h-full rounded-r-full bg-mint" style={{ width: `${row.balance > 0 ? (row.balance / most) * 100 : 0}%` }} /></span></div>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-5 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-3"><h3 className="text-[15px] font-bold tracking-[-0.01em]">Tell the group</h3><Segmented label="Language of the message" value={tongue} onChange={setTongue} className="w-[104px]" options={[{ value: "id", label: "ID", name: "Indonesian" }, { value: "en", label: "EN", name: "English" }]} /></div>
            <Button variant="sky" className="mt-3 w-full" onClick={() => void copyText(text, "Settlement")}><Copy />Copy settlement to WhatsApp</Button>
            <Button asChild className="mt-2 w-full"><a href={whatsappLink(text)} target="_blank" rel="noreferrer"><MessageCircle aria-hidden="true" />Open WhatsApp</a></Button>
            <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-muted">Look at the message</summary><pre data-testid="message" className="mt-1 rounded-2xl border border-line bg-well p-4 font-sans text-[14px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</pre></details>
          </div>
        </>
      ) : null}
    </section>
  );
}

function Ledger({ trip, all, onEdit }: { trip: Trip; all: readonly Expense[]; onEdit: (row: Expense) => void }) {
  const drop = useTrips((state) => state.drop);
  const name = (id: string) => trip.members.find((member) => member.id === id)?.name ?? "";
  const sorted = [...all].sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
  const days = [...new Set(sorted.map((row) => row.date))];
  return (
    <div className="space-y-7">
      {days.map((day) => (
        <section key={day} aria-label={dayText(day, "long")}>
          <h3 className="text-[14.5px] font-bold tracking-[-0.01em] text-muted">{dayText(day, "long")}</h3>
          <ul className="mt-2 border-y border-line">
            {sorted.filter((row) => row.date === day).map((row) => {
              const payment = row.kind === "payment";
              const Icon = payment ? HandCoins : CATEGORY[row.category].Icon;
              const who = row.split.mode === "equal" ? (row.split.among.length && row.split.among.length < trip.members.length ? `for ${row.split.among.map(name).filter(Boolean).join(", ")}` : "for all") : row.split.mode === "items" ? `${row.split.items.length} items` : `for ${Object.keys(row.split.amounts).map(name).filter(Boolean).join(", ")}`;
              return (
                <li key={row.id} className="border-t border-line first:border-t-0">
                  <button type="button" onClick={() => (payment ? drop("expenses", [row.id], "Payment removed") : onEdit(row))} className="-mx-2 flex min-h-16 w-[calc(100%+16px)] items-center gap-3.5 rounded-xl px-2 py-3 text-left hover:bg-well" aria-label={payment ? `Remove the payment: ${row.title}` : `Change ${row.title}, ${money(row.amount, row.currency)}`}>
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", payment ? "bg-mint/15 text-mint-ink" : "bg-well text-muted")}><Icon className="size-5" aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-[15.5px] leading-snug font-bold">{row.title}</span><span className="block text-[13.5px] text-muted">{payment ? "Paid back" : `${name(row.paidBy)} paid, ${who}`}</span></span>
                    <span className="shrink-0 text-right"><span className="figures block text-[15px] font-bold">{money(row.amount, row.currency)}</span>{row.currency !== trip.base ? <span className="figures block text-[13px] text-muted">{money(inBase(row, trip.base), trip.base)}</span> : null}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function Expenses({ trip }: { trip: Trip }) {
  const state = useTrips();
  const say = useUi((ui) => ui.say);
  const today = useToday();
  const [editing, setEditing] = useState<Expense | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => ofTrip(state.expenses, trip.id), [state.expenses, trip.id]);
  async function pdf() {
    setBusy(true);
    try {
      const { dossier } = await import("@/lib/dossier");
      const { pdf: file, name } = await dossier(trip, { events: ofTrip(state.events, trip.id), items: ofTrip(state.items, trip.id), expenses: all, milestones: ofTrip(state.milestones, trip.id) }, Date.now());
      save(file.output("blob"), name);
    } catch {
      say("The PDF could not be made");
    }
    setBusy(false);
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-10">
      <aside className="min-w-0 space-y-4 lg:order-2"><Total trip={trip} all={all} /><Button variant="sky" className="w-full lg:hidden" onClick={() => setEditing("new")}><Plus />Add an expense</Button>{trip.members.length > 1 ? <Settlement trip={trip} all={all} /> : null}</aside>
      <div className="min-w-0 lg:order-1">
        <div className="flex items-center justify-between gap-3"><h2 className="text-[20px] font-extrabold">Expenses</h2><Button variant="sky" className="max-lg:hidden" onClick={() => setEditing("new")}><Plus />Add</Button></div>
        <div className="mt-5">{all.length ? <Ledger trip={trip} all={all} onEdit={setEditing} /> : <p className="rounded-3xl border border-line bg-well p-6 text-[15px] leading-relaxed text-muted">Write down who paid what, in any currency and as often as you like. The app works out who owes whom, with the fewest transfers.</p>}</div>
        <div className="mt-7 flex flex-wrap gap-2"><Button size="sm" disabled={busy} onClick={() => void pdf()}><FileDown />{busy ? "Making the PDF" : "Trip dossier as PDF"}</Button><Button size="sm" variant="ghost" disabled={!all.length} onClick={() => save(new Blob(["\ufeff", csv(trip, all)], { type: "text/csv;charset=utf-8" }), `${slug(trip.name)}-expenses.csv`)}><Table />Table for Excel or Sheets</Button></div>
      </div>
      <ExpenseSheet trip={trip} editing={editing} today={today} onClose={() => setEditing(null)} />
    </div>
  );
}
