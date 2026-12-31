"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import type { PackItem } from "@/lib/types";
import { BAGS, readWeight } from "@/lib/weight";
import { useTrips } from "@/stores/trips";

export function ItemSheet({ item, categories, onClose }: { item: PackItem | null; categories: readonly string[]; onClose: () => void }) {
  return <Sheet open={item !== null} onClose={onClose} title="Change this" foot={<Button type="submit" form="item-form" variant="sky" className="flex-1">Save</Button>}>{item ? <Form key={item.id} item={item} categories={categories} onClose={onClose} /> : null}</Sheet>;
}
function Form({ item, categories, onClose }: { item: PackItem; categories: readonly string[]; onClose: () => void }) {
  const { put, drop } = useTrips();
  const [name, setName] = useState(item.name);
  const [weight, setWeight] = useState(item.grams === null ? "" : String(item.grams));
  const [quantity, setQuantity] = useState(item.quantity);
  const [bag, setBag] = useState(item.bag);
  const [category, setCategory] = useState(item.category);
  const [must, setMust] = useState(item.must);
  const [tried, setTried] = useState(false);
  const grams = weight.trim() ? readWeight(weight) : null;
  const wrong = { name: name.trim() ? null : "Give it a name", weight: weight.trim() && grams === null ? "Write 250 or 1.2 kg" : null };
  return (
    <form id="item-form" noValidate className="space-y-5" onSubmit={(event) => {
      event.preventDefault();
      setTried(true);
      if (wrong.name || wrong.weight) return;
      put("items", [{ ...item, name: name.trim(), grams, quantity, bag, category: category.trim(), must }]);
      onClose();
    }}>
      <Input id="item-name" label="Name" value={name} maxLength={80} wrong={tried ? wrong.name : null} onChange={(event) => setName(event.target.value)} />
      <div className="grid grid-cols-2 gap-4">
        <Input id="item-weight" label="Weight of one, in grams" inputMode="text" className="figures" value={weight} placeholder="Unknown" wrong={tried ? wrong.weight : null} onChange={(event) => setWeight(event.target.value)} />
        <div role="group" aria-label="How many"><p className="mb-1.5 text-[13px] font-semibold text-muted">How many</p><div className="flex items-center gap-1"><Button size="icon" className="size-12" aria-label="One less" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus /></Button><p className="figures flex-1 text-center text-[19px] font-bold" aria-live="polite">{quantity}</p><Button size="icon" className="size-12" aria-label="One more" disabled={quantity >= 99} onClick={() => setQuantity(quantity + 1)}><Plus /></Button></div></div>
      </div>
      <div><p className="mb-1.5 text-[13px] font-semibold text-muted">Where it goes</p><Segmented label="Where it goes" value={bag} onChange={setBag} options={BAGS.map(({ id, short }) => ({ value: id, label: short }))} /></div>
      <Input id="item-category" label="Group" value={category} maxLength={40} list="item-groups" onChange={(event) => setCategory(event.target.value)} />
      <datalist id="item-groups">{categories.map((text) => <option key={text} value={text} />)}</datalist>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="size-5 accent-(--sky)" checked={must} onChange={(event) => setMust(event.target.checked)} />Mandatory</label>
      <Button size="sm" variant="rose" onClick={() => { onClose(); drop("items", [item.id], `${item.name} deleted`); }}><Trash2 />Delete</Button>
    </form>
  );
}
