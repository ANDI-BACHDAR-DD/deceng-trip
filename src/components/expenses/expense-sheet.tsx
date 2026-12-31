"use client";

import { ClipboardPaste, Plus, ScanLine, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Area, box, Input, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { aiReady, askReceipt, shrink } from "@/lib/ask";
import { amountInput, DIGITS, money, readAmount } from "@/lib/money";
import { exchange, rateOf, rateText } from "@/lib/rates";
import { readReceipt } from "@/lib/receipt";
import { shares } from "@/lib/settle";
import { isDay } from "@/lib/time";
import { CATEGORIES, CURRENCIES, type Currency, type Expense, type Split, type Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useRates } from "@/stores/rates";
import { newId, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { CATEGORY } from "./icons";

type Line = { id: string; name: string; amount: string; who: string[] };
type Mode = Split["mode"];

export function ExpenseSheet({ trip, editing, today, onClose }: { trip: Trip; editing: Expense | "new" | null; today: string; onClose: () => void }) {
  const old = editing && editing !== "new" ? editing : null;
  return <Sheet open={editing !== null} onClose={onClose} title={old ? "Change the expense" : "Add an expense"} foot={<Button type="submit" form="expense-form" variant="sky" className="flex-1">{old ? "Save" : "Add"}</Button>}>{editing ? <Form key={old?.id ?? "new"} trip={trip} old={old} today={today} onClose={onClose} /> : null}</Sheet>;
}

/** Names to tap. Filled means that the person takes part. */
function People({ trip, chosen, onChange, label, small = false }: { trip: Trip; chosen: readonly string[]; onChange: (ids: string[]) => void; label: string; small?: boolean }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">{trip.members.map((member) => { const on = chosen.includes(member.id); return <button key={member.id} type="button" aria-pressed={on} onClick={() => onChange(on ? chosen.filter((id) => id !== member.id) : [...chosen, member.id])} className={cn("max-w-full truncate rounded-full border font-bold transition-colors", small ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-[14px]", on ? "border-sky bg-sky/15 text-sky-ink" : "border-line-strong text-muted hover:text-ink")}>{member.name}</button>; })}</div>;
}

function Form({ trip, old, today, onClose }: { trip: Trip; old: Expense | null; today: string; onClose: () => void }) {
  const { put, drop } = useTrips();
  const { say, online } = useUi();
  const rates = useRates((state) => state.rates);
  const everybody = trip.members.map(({ id }) => id);
  const [title, setTitle] = useState(old?.title ?? "");
  const [currency, setCurrency] = useState<Currency>(old?.currency ?? trip.base);
  const [amount, setAmount] = useState(old ? amountInput(old.amount, old.currency) : "");
  const [category, setCategory] = useState(old?.category ?? "food");
  const [date, setDate] = useState(old?.date ?? (today >= trip.start && today <= trip.end ? today : today < trip.start ? today : trip.end));
  const [paidBy, setPaidBy] = useState(old?.paidBy ?? everybody[0]!);
  const [mode, setMode] = useState<Mode>(old?.split.mode ?? "equal");
  const [among, setAmong] = useState<string[]>(old?.split.mode === "equal" && old.split.among.length ? old.split.among : everybody);
  const [amounts, setAmounts] = useState<Record<string, string>>(() => (old?.split.mode === "custom" ? Object.fromEntries(Object.entries(old.split.amounts).map(([id, part]) => [id, amountInput(part, old.currency)])) : {}));
  const [lines, setLines] = useState<Line[]>(() => (old?.split.mode === "items" ? old.split.items.map((item) => ({ ...item, amount: amountInput(item.amount, old.currency) })) : [{ id: newId(), name: "", amount: "", who: [] }]));
  const [rate, setRate] = useState(() => (old ? String(Number(old.rate.toPrecision(8))) : ""));
  const [tried, setTried] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  const [ai, setAi] = useState(false);
  const [scan, setScan] = useState<"idle" | "busy" | string>("idle");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { void aiReady().then(setAi); }, [online]);

  const foreign = currency !== trip.base;
  const typed = Number(rate.replace(",", "."));
  const used = foreign ? (rate.trim() ? typed : rateOf(rates, currency, trip.base)) : 1;
  const fills = lines.filter((line) => line.name.trim() || line.amount.trim());
  const read = fills.map((line) => readAmount(line.amount, currency));
  const sum = read.reduce<number>((all, part) => all + (part ?? 0), 0);
  // Without an amount of its own, a bill costs what its lines add up to.
  const total = amount.trim() ? readAmount(amount, currency) : mode === "items" && sum ? sum : null;
  const parts = trip.members.map(({ id }) => (amounts[id]?.trim() ? readAmount(amounts[id], currency) : 0));
  const given = parts.reduce<number>((all, part) => all + (part ?? 0), 0);
  const wrong = {
    amount: total ? null : "How much was it?",
    date: isDay(date) ? null : "Pick a day",
    rate: used > 0 && Number.isFinite(used) ? null : "This is not a rate",
    split: mode === "equal" ? (among.length ? null : "Choose at least one person") : mode === "custom" ? (parts.includes(null) ? "One of these is not an amount" : total !== null && given !== total ? `${given > total ? "Too much" : "Still open"}: ${money(Math.abs(total - given), currency)}` : null) : !fills.length ? "Add at least one line" : read.includes(null) ? "One of the prices is not an amount" : null,
  };
  const split: Split = mode === "equal" ? { mode, among: among.length === everybody.length ? [] : among } : mode === "custom" ? { mode, amounts: Object.fromEntries(trip.members.map(({ id }, i) => [id, parts[i] ?? 0]).filter(([, part]) => part)) } : { mode, items: fills.map((line, i) => ({ id: line.id, name: line.name.trim() || `Line ${i + 1}`, amount: read[i] ?? 0, who: line.who.length === everybody.length ? [] : line.who })) };
  const preview = total && !wrong.split ? shares({ amount: total, split }, trip.members) : null;
  const shown = (message: string | null) => (tried ? message : null);

  function fill(found: { title: string; date: string | null; currency: Currency | null; items: { name: string; amount: number }[]; total: number }) {
    const now = found.currency ?? currency;
    if (found.currency) { setCurrency(found.currency); setRate(""); }
    if (found.title && !title.trim()) setTitle(found.title);
    if (found.date) setDate(found.date);
    setAmount(amountInput(found.total, now));
    if (found.items.length) {
      setMode("items");
      setLines(found.items.map((item) => ({ id: newId(), name: item.name, amount: amountInput(item.amount, now), who: [] })));
    }
    setPasting(false);
    say(found.items.length ? `${found.items.length} lines found. Tap who had what` : "Total found");
  }
  async function photo(file: File) {
    setScan("busy");
    try {
      const found = await askReceipt({ start: trip.start, image: await shrink(file) });
      const now = found.currency ?? currency;
      const minor = (value: number) => Math.round(value * 10 ** DIGITS[now]);
      fill({ ...found, items: found.items.map((item) => ({ name: item.name, amount: minor(item.total) })), total: minor(found.total) });
      setScan("idle");
    } catch (error) {
      setScan(error instanceof Error ? error.message : "The AI could not read this");
    }
  }
  function submit() {
    setTried(true);
    if (Object.values(wrong).some(Boolean) || !total) return;
    put("expenses", [{ id: old?.id ?? newId(), tripId: trip.id, kind: "expense", title: title.trim() || CATEGORY[category].name, category, date, amount: total, currency, rate: used, paidBy, split }]);
    say(old ? "Saved" : "Expense added");
    onClose();
  }
  const change = (id: string, part: Partial<Line>) => setLines(lines.map((line) => (line.id === id ? { ...line, ...part } : line)));
  return (
    <form id="expense-form" noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <div className="grid grid-cols-[1fr_104px] gap-3">
        <Input id="expense-amount" label="Amount" inputMode="decimal" className="figures h-16 text-[28px] font-extrabold" value={amount} placeholder={mode === "items" && sum ? amountInput(sum, currency) : "0"} wrong={shown(wrong.amount)} onChange={(event) => setAmount(event.target.value)} />
        <Select id="expense-currency" label="Currency" className="h-16 text-[18px] font-bold" value={currency} onChange={(event) => { setCurrency(event.target.value as Currency); setRate(""); }}>{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</Select>
      </div>
      {foreign ? (
        <div className="flex items-end gap-3 rounded-2xl border border-line bg-well p-4">
          <Input id="expense-rate" outer="w-[150px] shrink-0" label={`1 ${currency} in ${trip.base}`} inputMode="decimal" className="figures" value={rate} placeholder={rateText(rateOf(rates, currency, trip.base)).replace(/,/g, "")} wrong={shown(wrong.rate)} onChange={(event) => setRate(event.target.value)} />
          <p className="min-w-0 pb-1 text-[14px] leading-snug text-muted">{total && !wrong.rate ? <><span className="figures block text-[17px] font-bold text-ink">{money(exchange(total, currency, trip.base, used), trip.base)}</span>{rate.trim() ? "at your rate" : "at the stored rate"}</> : "Change it if your bank took another one."}</p>
        </div>
      ) : null}
      <Input id="expense-title" label="What for" value={title} maxLength={80} placeholder={CATEGORY[category].name} onChange={(event) => setTitle(event.target.value)} />
      <div role="radiogroup" aria-label="Category" className="grid grid-cols-6 gap-1.5">{CATEGORIES.map((id) => { const { name, Icon } = CATEGORY[id]; const on = id === category; return <button key={id} type="button" role="radio" aria-checked={on} aria-label={name} title={name} onClick={() => setCategory(id)} className={cn("grid h-12 place-items-center rounded-xl border", on ? "border-sky bg-sky/15 text-sky-ink" : "border-line-strong text-muted hover:text-ink")}><Icon className="size-5" aria-hidden="true" /></button>; })}</div>
      <div className="grid grid-cols-2 gap-4"><Select id="expense-payer" label="Paid by" value={paidBy} onChange={(event) => setPaidBy(event.target.value)}>{trip.members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</Select><Input id="expense-date" type="date" label="Day" value={date} wrong={shown(wrong.date)} onChange={(event) => setDate(event.target.value)} /></div>
      {trip.members.length > 1 || mode === "items" ? (
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold text-muted">Split</legend>
          <Segmented label="How to split" value={mode} onChange={setMode} options={[{ value: "equal", label: "Evenly" }, { value: "custom", label: "By amount" }, { value: "items", label: "By item" }]} />
          <div className="mt-3.5">
            {mode === "equal" ? <People trip={trip} chosen={among} onChange={setAmong} label="Who takes part" /> : mode === "custom" ? (
              <div className="space-y-2">{trip.members.map((member) => <label key={member.id} className="grid grid-cols-[1fr_150px] items-center gap-3 text-[15px] font-bold"><span className="truncate">{member.name}</span><input className={cn(box, "figures text-right")} inputMode="decimal" value={amounts[member.id] ?? ""} placeholder="0" onChange={(event) => setAmounts({ ...amounts, [member.id]: event.target.value })} /></label>)}</div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => setPasting(!pasting)}><ClipboardPaste />Paste receipt text</Button>{ai && online ? <><input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void photo(file); event.target.value = ""; }} /><Button size="sm" disabled={scan === "busy"} onClick={() => input.current?.click()}><ScanLine />{scan === "busy" ? "Reading" : "Scan a receipt"}</Button></> : null}</div>
                {ai && online ? <p className="text-[13px] text-muted">A scan sends the photo to Gemini by Google.</p> : null}
                {scan !== "idle" && scan !== "busy" ? <p role="alert" className="text-[13.5px] font-semibold text-rose-ink">{scan}</p> : null}
                {pasting ? <div className="rounded-2xl border border-line p-4"><Area id="receipt-text" label="One line for each thing, with its price" className="font-mono text-[14px]" value={text} maxLength={8_000} placeholder={"Ayam taliwang 85.000\nEs teh 5.000\nTotal 99.000"} onChange={(event) => setText(event.target.value)} /><Button size="sm" variant="ink" className="mt-3" disabled={!text.trim()} onClick={() => { const found = readReceipt(text, currency, trip.start); if (found) fill(found); else say("No prices found in this text"); }}>Read it</Button></div> : null}
                <ul className="space-y-3">
                  {lines.map((line, i) => (
                    <li key={line.id} className="rounded-2xl border border-line p-3">
                      <div className="flex gap-2"><input aria-label={`Line ${i + 1}, name`} className={box} value={line.name} maxLength={80} placeholder="What" onChange={(event) => change(line.id, { name: event.target.value })} /><input aria-label={`Line ${i + 1}, price`} className={cn(box, "figures w-[118px] shrink-0 text-right")} inputMode="decimal" value={line.amount} placeholder="0" onChange={(event) => change(line.id, { amount: event.target.value })} />{lines.length > 1 ? <Button size="icon" variant="ghost" className="-mr-1 h-12 w-9" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((other) => other.id !== line.id))}><X /></Button> : null}</div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2"><People small trip={trip} chosen={line.who} onChange={(who) => change(line.id, { who })} label={`Who had line ${i + 1}`} />{line.who.length ? null : <span className="text-[13px] text-muted">Shared by all</span>}</div>
                    </li>
                  ))}
                </ul>
                <Button size="sm" variant="ghost" onClick={() => setLines([...lines, { id: newId(), name: "", amount: "", who: [] }])}><Plus />Add a line</Button>
                {total !== null && sum > 0 && total !== sum ? <p className="text-[14px] leading-relaxed text-muted">{total > sum ? `${money(total - sum, currency)} of tax and service` : `${money(sum - total, currency)} of discount`} goes to each one in the proportion of what they had.</p> : null}
              </div>
            )}
          </div>
          {shown(wrong.split) || (mode === "custom" && total !== null && given > 0 && wrong.split) ? <p role="alert" className="mt-2.5 text-[13.5px] font-semibold text-rose-ink">{wrong.split}</p> : null}
          {preview && trip.members.length > 1 ? <p className="mt-3.5 text-[14px] leading-relaxed text-muted" aria-live="polite">{trip.members.filter(({ id }) => preview[id]).map(({ id, name }) => `${name} ${money(preview[id]!, currency)}`).join(", ")}</p> : null}
        </fieldset>
      ) : null}
      {old ? <Button size="sm" variant="rose" onClick={() => { onClose(); drop("expenses", [old.id], `${old.title} deleted`); }}><Trash2 />Delete</Button> : null}
    </form>
  );
}
