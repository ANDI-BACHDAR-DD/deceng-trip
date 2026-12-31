"use client";

import { ListPlus, Plus, RotateCcw } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Tick } from "@/components/trip/milestones";
import { Button } from "@/components/ui/button";
import { box } from "@/components/ui/field";
import { Meter } from "@/components/ui/meter";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { PRESETS, presetFor, type Preset } from "@/data/presets";
import { fromPreset, grouped, readItem, type Grouping } from "@/lib/packing";
import type { Bag, PackItem, Trip } from "@/lib/types";
import { cn, SPRING } from "@/lib/utils";
import { BAGS, load, weightText } from "@/lib/weight";
import { newId, ofTrip, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { Gauges } from "./gauges";
import { ItemSheet } from "./item-sheet";

function Row({ item, by, onEdit }: { item: PackItem; by: Grouping; onEdit: () => void }) {
  const put = useTrips((state) => state.put);
  const total = item.grams === null ? null : item.grams * item.quantity;
  return (
    <motion.li layout="position" transition={SPRING} className="flex items-stretch border-t border-line first:border-t-0">
      <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3.5 py-2.5">
        <input type="checkbox" className="peer sr-only" checked={item.packed} onChange={() => put("items", [{ ...item, packed: !item.packed }])} />
        <Tick on={item.packed} />
        <span className="min-w-0"><span className={cn("block text-[15.5px] leading-snug font-bold", item.packed && "text-muted")}>{item.name}{item.quantity > 1 ? <span className="figures ml-1.5 text-[14px] text-muted">x{item.quantity}</span> : null}</span>{item.must || by === "category" ? <span className="block text-[13px] font-semibold text-muted">{[item.must && "Mandatory", by === "category" && BAGS.find(({ id }) => id === item.bag)!.name].filter(Boolean).join(", ")}</span> : null}</span>
      </label>
      <button type="button" onClick={onEdit} aria-label={`Change ${item.name}, ${total === null ? "no weight" : weightText(total)}`} className={cn("figures -mr-2 shrink-0 rounded-xl px-2 text-[14.5px] font-semibold hover:bg-well", total === null ? "font-sans tracking-normal text-sky-ink" : "text-muted")}>{total === null ? "Add weight" : weightText(total)}</button>
    </motion.li>
  );
}

/** One line to type into, for when the bag lies open on the bed. */
function QuickAdd({ trip, items }: { trip: Trip; items: readonly PackItem[] }) {
  const put = useTrips((state) => state.put);
  const [text, setText] = useState("");
  const [bag, setBag] = useState<Bag>(items.some((item) => item.bag === "checked") ? "checked" : "cabin");
  const read = readItem(text);
  return (
    <form className="glass rounded-3xl p-4" onSubmit={(event) => {
      event.preventDefault();
      if (!read) return;
      put("items", [{ ...read, id: newId(), tripId: trip.id, category: "Added by you", bag, packed: false, must: false, order: items.reduce((most, item) => Math.max(most, item.order + 1), 0) }]);
      setText("");
    }}>
      <div className="flex gap-2"><input aria-label="Add a thing" className={box} value={text} maxLength={100} placeholder="Socks 55 g x4" autoComplete="off" onChange={(event) => setText(event.target.value)} /><Button type="submit" variant="sky" size="icon" className="size-12" aria-label="Add to the list" disabled={!read}><Plus /></Button></div>
      <Segmented label="Bag for it" value={bag} onChange={setBag} className="mt-2.5" options={BAGS.map(({ id, short }) => ({ value: id, label: short }))} />
      {read && (read.grams !== null || read.quantity > 1) ? <p className="mt-2 px-1 text-[13.5px] text-muted">{read.name}, {read.quantity > 1 ? `${read.quantity} times ` : ""}{read.grams === null ? "weight unknown" : weightText(read.grams)}</p> : null}
    </form>
  );
}

function PresetCard({ preset, items, onAdd }: { preset: Preset; items: readonly PackItem[]; onAdd: () => void }) {
  const fresh = fromPreset(preset.id, items);
  const weights = (["cabin", "checked", "vest"] as const).map((bag) => ({ bag, now: load(bag, fresh, { cabin: 1, checked: 1, vest: 1 }) })).filter(({ now }) => now.pieces);
  return (
    <article className="rounded-2xl border border-line-strong p-5">
      <h3 className="text-[17px] font-extrabold">{preset.name}</h3><p className="mt-1 text-[14px] leading-relaxed text-muted">{preset.detail}</p>
      <p className="mt-2 text-[14px] font-semibold">{fresh.length ? `${fresh.length} ${fresh.length === 1 ? "thing" : "things"}. ` : "All of it is on your list. "}{weights.map(({ bag, now }) => `${BAGS.find(({ id }) => id === bag)!.short} ${weightText(now.grams)}`).join(", ")}</p>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2"><Button size="sm" variant="ink" disabled={!fresh.length} onClick={onAdd}><ListPlus />Add {fresh.length < preset.items.length && fresh.length ? "the missing" : "these"}</Button>{preset.source ? <a href={preset.source.url} target="_blank" rel="noreferrer" className="text-[13.5px] font-semibold text-muted underline decoration-line-strong underline-offset-4 hover:text-ink">{preset.source.label}</a> : null}</div>
    </article>
  );
}

export function Packing({ trip }: { trip: Trip }) {
  const { items: every, put, drop } = useTrips();
  const say = useUi((state) => state.say);
  const items = useMemo(() => ofTrip(every, trip.id), [every, trip.id]);
  const [by, setBy] = useState<Grouping>("bag");
  const [left, setLeft] = useState(false);
  const [presets, setPresets] = useState(false);
  const [editing, setEditing] = useState<PackItem | null>(null);
  const packed = items.filter((item) => item.packed).length;
  const groups = grouped(left ? items.filter((item) => !item.packed) : items, by);
  const add = (preset: Preset) => {
    const rows = fromPreset(preset.id, items).map((item) => ({ ...item, id: newId(), tripId: trip.id }));
    put("items", rows);
    setPresets(false);
    say(`${rows.length} added`, () => drop("items", rows.map((row) => row.id)));
  };
  const order = [...PRESETS].sort((a, b) => Number(b.id === presetFor[trip.kind]) - Number(a.id === presetFor[trip.kind]));
  if (!items.length) return <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-10"><section aria-label="Start with a list"><h2 className="text-[20px] font-extrabold">Start with a list</h2><div className="mt-4 space-y-3">{order.map((preset) => <PresetCard key={preset.id} preset={preset} items={items} onAdd={() => add(preset)} />)}</div></section><QuickAdd trip={trip} items={items} /></div>;
  const share = packed / items.length;
  return (
    <div className="space-y-8">
      <Gauges trip={trip} items={items} />
      <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-10">
        <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:order-2">
          <QuickAdd trip={trip} items={items} />
          <div className="flex gap-2"><Button size="sm" className="flex-1" onClick={() => setPresets(true)}><ListPlus />Ready-made lists</Button><Button size="sm" variant="ghost" disabled={!packed} onClick={() => { const before = items.filter((item) => item.packed); put("items", before.map((item) => ({ ...item, packed: false }))); say("All ticks removed, for the way back", () => put("items", before)); }}><RotateCcw />Untick all</Button></div>
        </aside>
        <div className="min-w-0 lg:order-1">
          <div className="flex items-end justify-between gap-4"><h2 className="text-[20px] font-extrabold">{share === 1 ? "Everything is packed" : "The list"}</h2><p className="figures text-[15px] font-bold" data-testid="packed">{packed}<span className="text-muted">/{items.length}</span></p></div>
          <Meter share={share} tone="mint" label="Packed" className="mt-3" />
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><Segmented label="Sorted by" value={by} onChange={setBy} options={[{ value: "bag", label: "By bag" }, { value: "category", label: "By group" }]} className="min-w-[200px]" /><label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[14.5px] font-semibold"><input type="checkbox" className="size-5 accent-(--sky)" checked={left} onChange={(event) => setLeft(event.target.checked)} />Only what is left</label></div>
          <div className="mt-6 space-y-7">
            {groups.map((group) => {
              const all = by === "bag" ? items.filter((item) => item.bag === group.key) : items.filter((item) => item.category === group.key);
              return <section key={group.key} aria-label={group.name}><div className="flex items-baseline justify-between"><h3 className="text-[16.5px] font-extrabold">{group.name}</h3><p className="figures text-[13.5px] font-semibold text-muted">{all.filter((item) => item.packed).length}/{all.length}</p></div><ul className="mt-1.5 border-y border-line"><AnimatePresence initial={false}>{group.items.map((item) => <Row key={item.id} item={item} by={by} onEdit={() => setEditing(item)} />)}</AnimatePresence></ul></section>;
            })}
            {left && !groups.length ? <p className="text-[15px] text-muted">Nothing is left to pack.</p> : null}
          </div>
        </div>
      </div>
      <Sheet open={presets} onClose={() => setPresets(false)} title="Ready-made lists" lead="Things that you already have are skipped. The weights are common ones, so weigh what matters."><div className="space-y-3">{order.map((preset) => <PresetCard key={preset.id} preset={preset} items={items} onAdd={() => add(preset)} />)}</div></Sheet>
      <ItemSheet item={editing} categories={[...new Set(items.map((item) => item.category).filter(Boolean))]} onClose={() => setEditing(null)} />
    </div>
  );
}
