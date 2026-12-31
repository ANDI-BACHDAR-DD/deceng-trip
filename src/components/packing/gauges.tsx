"use client";

import { ArrowRight, BatteryWarning, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Meter } from "@/components/ui/meter";
import { Sheet } from "@/components/ui/sheet";
import { relief, wrongInHold } from "@/lib/packing";
import type { PackItem, Trip, WeighedBag } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BAGS, excessText, kilos, load, readWeight, WEIGHED, weightText, type Load } from "@/lib/weight";
import { useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";

const nameOf = (bag: string) => BAGS.find(({ id }) => id === bag)!.name;

function Gauge({ now }: { now: Load }) {
  const over = now.state === "over";
  const near = now.state === "near";
  return (
    <section aria-label={nameOf(now.bag)} data-testid={`gauge-${now.bag}`} className={cn("glass rounded-3xl p-5", over && "border-rose/60")}>
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-[15px] font-bold tracking-[-0.01em]">{nameOf(now.bag)}</h3><p className="text-[13px] font-semibold text-muted">{now.pieces} {now.pieces === 1 ? "thing" : "things"}</p></div>
      <p className={cn("figures mt-3 text-[38px] font-extrabold", over ? "text-rose-ink" : near ? "text-amber-ink" : "text-ink", "leading-none")}>{(now.grams / 1_000).toFixed(1)}<span className="ml-1.5 text-[16px] text-muted">/ {kilos(now.limit!)}</span></p>
      <Meter share={now.share} tone={over ? "rose" : near ? "amber" : "mint"} alarm={over} label={`${nameOf(now.bag)}, share of the limit`} className="mt-4 h-2.5" />
      <p className={cn("mt-3 text-[14px] font-bold", over ? "text-rose-ink" : near ? "text-amber-ink" : "text-mint-ink")}>{over ? <span className="figures animate-[alarm_1.4s_ease-in-out_infinite]">OVERWEIGHT {excessText(now.excess)}</span> : near ? `Close to the limit, ${weightText(now.limit! - now.grams)} left` : `${weightText(now.limit! - now.grams)} left`}</p>
      {now.unknown ? <p className="mt-1 text-[13px] leading-snug text-muted">{now.unknown} without a weight, so the real weight is higher.</p> : null}
    </section>
  );
}

export function Gauges({ trip, items }: { trip: Trip; items: readonly PackItem[] }) {
  const put = useTrips((state) => state.put);
  const say = useUi((state) => state.say);
  const [editing, setEditing] = useState(false);
  const all = WEIGHED.map((bag) => load(bag, items, trip.limits));
  const used = all.filter((one) => one.pieces > 0);
  const worn = load("worn", items, trip.limits);
  const move = (item: PackItem, to: PackItem["bag"]) => {
    put("items", [{ ...item, bag: to }]);
    say(`${item.name} moved to the ${nameOf(to).toLowerCase()}`, () => put("items", [item]));
  };
  const batteries = wrongInHold(items);
  return (
    <div className="space-y-3">
      <div className={cn("grid gap-3", used.length > 1 && "sm:grid-cols-2", used.length > 2 && "lg:grid-cols-3")}>{used.map((one) => <Gauge key={one.bag} now={one} />)}</div>
      {used.filter((one) => one.state === "over").map((one) => {
        const help = relief(one.bag, items, trip.limits);
        return help ? (
          <div key={one.bag} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose/50 bg-rose/10 p-4">
            <p className="min-w-0 flex-1 basis-56 text-[14.5px] leading-relaxed">{help.to ? <><strong className="font-bold">{help.item.name}</strong> ({weightText(help.item.grams! * help.item.quantity)}) fits into the {nameOf(help.to).toLowerCase()}. That solves it, with {weightText(help.left)} left there.</> : <>No other bag has room. Leaving <strong className="font-bold">{help.item.name}</strong> ({weightText(help.item.grams! * help.item.quantity)}) at home solves it.</>}</p>
            {help.to ? <Button size="sm" variant="ink" onClick={() => move(help.item, help.to!)}>Move it<ArrowRight /></Button> : null}
          </div>
        ) : null;
      })}
      {batteries.length ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber/50 bg-amber/10 p-4">
          <p className="flex min-w-0 flex-1 basis-56 gap-3 text-[14.5px] leading-relaxed"><BatteryWarning className="mt-0.5 size-5 shrink-0 text-amber-ink" aria-hidden="true" /><span><strong className="font-bold">{batteries.map((item) => item.name).join(", ")}</strong> may not go into checked baggage. From 2027 the rule is two power banks at most, each up to 100 Wh, in the cabin.</span></p>
          <Button size="sm" variant="ink" onClick={() => { const before = batteries; put("items", batteries.map((item) => ({ ...item, bag: "cabin" as const }))); say("Moved to the cabin bag", () => put("items", before)); }}>Move to cabin</Button>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-[14px] text-muted">{worn.pieces ? <>On you: <span className="figures font-semibold text-ink">{weightText(worn.grams)}</span>, not counted</> : null}</p><Button size="sm" variant="ghost" onClick={() => setEditing(true)}><SlidersHorizontal />Change limits</Button></div>
      <Sheet open={editing} onClose={() => setEditing(false)} title="Weight limits" lead="What counts is on your ticket. Many airlines allow 7 kg in the cabin, some 8 or 10." foot={<Button type="submit" form="limits" variant="sky" className="flex-1">Save</Button>}>{editing ? <Limits trip={trip} onDone={() => setEditing(false)} /> : null}</Sheet>
    </div>
  );
}

function Limits({ trip, onDone }: { trip: Trip; onDone: () => void }) {
  const put = useTrips((state) => state.put);
  const [text, setText] = useState<Record<WeighedBag, string>>({ cabin: String(trip.limits.cabin / 1_000), checked: String(trip.limits.checked / 1_000), vest: String(trip.limits.vest / 1_000) });
  const [tried, setTried] = useState(false);
  const read = (bag: WeighedBag) => { const grams = readWeight(`${text[bag]} kg`); return grams && grams >= 100 ? grams : null; };
  return (
    <form id="limits" noValidate className="grid grid-cols-3 gap-3" onSubmit={(event) => {
      event.preventDefault();
      setTried(true);
      const [cabin, checked, vest] = WEIGHED.map(read);
      if (!cabin || !checked || !vest) return;
      put("trips", [{ ...trip, limits: { cabin, checked, vest } }]);
      onDone();
    }}>
      {WEIGHED.map((bag) => <Input key={bag} id={`limit-${bag}`} label={`${BAGS.find(({ id }) => id === bag)!.short}, kg`} inputMode="decimal" className="figures" value={text[bag]} wrong={tried && !read(bag) ? "In kg" : null} onChange={(event) => setText({ ...text, [bag]: event.target.value })} />)}
    </form>
  );
}
