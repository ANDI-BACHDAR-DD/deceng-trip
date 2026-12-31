"use client";

import { ArrowUpDown, Delete, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { countryOf } from "@/data/places";
import { useToday } from "@/hooks/use-trip";
import { DIGITS, money } from "@/lib/money";
import { exchange, RATES_SOURCE, rateOf, rateText } from "@/lib/rates";
import { dayText, daysBetween } from "@/lib/time";
import { CURRENCIES, type Currency, type Trip } from "@/lib/types";
import { useRates } from "@/stores/rates";
import { useUi } from "@/stores/ui";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"] as const;

function Pick({ value, onChange, label }: { value: Currency; onChange: (value: Currency) => void; label: string }) {
  return <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value as Currency)} className="h-11 shrink-0 rounded-xl border border-line-strong bg-solid px-2.5 text-[15px] font-bold">{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</select>;
}

/** For the shop: a price in, what it means at home out. Large keys, no connection. */
export function Converter({ trip }: { trip: Trip }) {
  const { rates, busy, refresh, setOwn } = useRates();
  const { say, online } = useUi();
  const today = useToday();
  const there = countryOf(trip.dest)?.currency ?? trip.base;
  const home = countryOf(trip.home)?.currency ?? "IDR";
  const [from, setFrom] = useState<Currency>(there === home ? "EUR" : there);
  const [to, setTo] = useState<Currency>(home);
  const [text, setText] = useState("");
  const [own, setOwnText] = useState("");
  const rate = rateOf(rates, from, to);
  // The keys only make plain numbers with one point, so nothing has to be guessed here.
  const minor = text ? Math.round(Number(text) * 10 ** DIGITS[from]) : 0;
  const age = daysBetween(rates.day, today);
  const press = (key: (typeof KEYS)[number]) => setText((now) => {
    if (key === "back") return now.slice(0, -1);
    if (key === ".") return !DIGITS[from] || now.includes(".") ? now : `${now || "0"}.`;
    const [, cents] = now.split(".");
    if ((cents !== undefined && cents.length >= DIGITS[from]) || now.replace(".", "").length >= 10) return now;
    return now === "0" ? key : now + key;
  });
  const swap = () => { setFrom(to); setTo(from); setText(""); };
  function keep() {
    const value = Number(own.replace(",", "."));
    if (!(value > 0)) return say("This is not a rate");
    // Stored as units per euro. The side that is not the euro gets the new value.
    const [side, perEuro] = to === "EUR" ? [from, rates.perEuro.EUR / value] : [to, rates.perEuro[from] * value];
    setOwn(side, perEuro, today);
    say(Math.abs(rateOf(useRates.getState().rates, from, to) / value - 1) < 1e-9 ? "Your rate is saved" : "This is too far from the usual rate");
    setOwnText("");
  }
  return (
    <section aria-labelledby="converter" className="glass rounded-3xl p-6">
      <h2 id="converter" className="text-[20px] font-extrabold">Converter</h2>
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-3"><Pick value={from} label="From" onChange={(next) => { if (next === to) setTo(from); setFrom(next); setText(""); }} /><output aria-label="Amount" className="figures min-w-0 flex-1 truncate text-right text-[34px] leading-none font-extrabold">{text || "0"}</output></div>
        <div className="flex items-center gap-3"><span className="h-px flex-1 bg-line" /><Button size="icon" variant="ghost" aria-label="Swap the currencies" onClick={swap}><ArrowUpDown /></Button><span className="h-px flex-1 bg-line" /></div>
        <div className="flex items-center gap-3"><Pick value={to} label="To" onChange={(next) => { if (next === from) setFrom(to); setTo(next); setText(""); }} /><output aria-label="Result" aria-live="polite" data-testid="result" className="figures min-w-0 flex-1 text-right text-[26px] leading-tight font-extrabold text-sky-ink [overflow-wrap:anywhere]">{money(exchange(minor, from, to, rate), to)}</output></div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2">{KEYS.map((key) => <button key={key} type="button" onClick={() => press(key)} disabled={key === "." && !DIGITS[from]} aria-label={key === "back" ? "Delete the last digit" : key} className="figures grid h-14 place-items-center rounded-2xl border border-line bg-well text-[22px] font-bold transition-[scale,background-color] active:scale-95 active:bg-line-strong disabled:opacity-30">{key === "back" ? <Delete className="size-6" aria-hidden="true" /> : key}</button>)}</div>
      <div className="mt-4 flex items-start justify-between gap-3">
        <p className="text-[13.5px] leading-relaxed text-muted"><span className="figures font-semibold text-ink">1 {from} = {rateText(rate)} {to}</span><br />{rates.own ? "With your own rate" : <a href={RATES_SOURCE} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">European Central Bank</a>}, {dayText(rates.day, "full")}{age > 14 ? <span className="font-semibold text-amber-ink">, {age} days old</span> : null}</p>
        <Button size="sm" disabled={busy || !online} onClick={() => void refresh().then((done) => say(done ? "Rates are up to date" : "The rates could not be loaded. The stored ones stay"))}><RefreshCw className={busy ? "animate-spin" : undefined} />Update</Button>
      </div>
      <details className="mt-2"><summary className="flex min-h-11 cursor-pointer items-center text-[14px] font-semibold text-muted">Use the rate of the exchange office</summary><form className="flex items-end gap-2 pt-1" onSubmit={(event) => { event.preventDefault(); keep(); }}><Input id="own-rate" outer="flex-1" label={`1 ${from} in ${to}`} inputMode="decimal" className="figures" value={own} onChange={(event) => setOwnText(event.target.value)} /><Button type="submit" variant="ink">Use it</Button></form></details>
    </section>
  );
}
