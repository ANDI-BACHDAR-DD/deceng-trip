"use client";

import { Check, Plus } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { COUNTRIES, PLACES } from "@/data/places";
import { isZone } from "@/lib/time";
import type { Spot } from "@/lib/types";
import { cn } from "@/lib/utils";

const ZONES = Intl.supportedValuesOf("timeZone");

/** Finds an airport by its city, its code or its country. A place that is not in the list can be added by hand. */
export function PlacePicker({ label, value, onChange, wrong }: { label: string; value: Spot | null; onChange: (spot: Spot | null) => void; wrong?: string | null }) {
  const id = useId();
  const [text, setText] = useState(value ? `${value.city} (${value.code})` : "");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [own, setOwn] = useState<{ city: string; code: string; country: string; zone: string } | null>(null);
  const found = useMemo(() => {
    const word = text.trim().toLowerCase();
    if (!word || value) return PLACES.slice(0, 6);
    const score = (spot: Spot) => (spot.code.toLowerCase() === word ? 0 : spot.city.toLowerCase().startsWith(word) ? 1 : `${spot.city} ${COUNTRIES[spot.country]?.name}`.toLowerCase().includes(word) ? 2 : 9);
    return PLACES.filter((spot) => score(spot) < 9).sort((a, b) => score(a) - score(b)).slice(0, 6);
  }, [text, value]);
  const pick = (spot: Spot) => {
    onChange(spot);
    setText(`${spot.city} (${spot.code})`);
    setOpen(false);
    setOwn(null);
  };
  if (own) {
    const done = own.city.trim() && /^[A-Z]{3}$/.test(own.code) && isZone(own.zone);
    return (
      <fieldset className="grid grid-cols-[1fr_92px] gap-3 rounded-2xl border border-line p-4">
        <legend className="px-1.5 text-[13px] font-semibold text-muted">{label}</legend>
        <Input id={`${id}-city`} label="City" value={own.city} maxLength={40} onChange={(event) => setOwn({ ...own, city: event.target.value })} />
        <Input id={`${id}-code`} label="Code" className="figures uppercase" value={own.code} maxLength={3} placeholder="ABC" onChange={(event) => setOwn({ ...own, code: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
        <Select id={`${id}-country`} label="Country" outer="col-span-2" value={own.country} onChange={(event) => setOwn({ ...own, country: event.target.value })}><option value="">Another country</option>{Object.entries(COUNTRIES).map(([code, { name }]) => <option key={code} value={code}>{name}</option>)}</Select>
        <Select id={`${id}-zone`} label="Time zone" outer="col-span-2" value={own.zone} onChange={(event) => setOwn({ ...own, zone: event.target.value })}>{ZONES.map((zone) => <option key={zone} value={zone}>{zone.replace(/_/g, " ")}</option>)}</Select>
        <div className="col-span-2 flex gap-2"><Button size="sm" variant="ink" disabled={!done} onClick={() => pick({ ...own, city: own.city.trim() })}>Use this place</Button><Button size="sm" variant="ghost" onClick={() => setOwn(null)}>Back to the list</Button></div>
      </fieldset>
    );
  }
  return (
    <div className="relative" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <Input
        id={id} label={label} value={text} wrong={wrong ?? null} placeholder="City or airport" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined}
        onFocus={(event) => { setOpen(true); setAt(0); event.target.select(); }}
        onChange={(event) => { setText(event.target.value); onChange(null); setOpen(true); setAt(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setAt((at + (event.key === "ArrowDown" ? 1 : found.length - 1)) % Math.max(1, found.length));
          } else if (event.key === "Enter" && open && found[at]) {
            event.preventDefault();
            pick(found[at]);
          } else if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {open ? (
        <div className="absolute inset-x-0 z-10 mt-1.5 overflow-hidden rounded-2xl border border-line-strong bg-solid p-1.5 shadow-(--shade)">
          <ul id={`${id}-list`} role="listbox" aria-label={label}>
            {found.map((spot, i) => (
              <li key={spot.code} id={`${id}-${i}`} role="option" aria-selected={value?.code === spot.code} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(spot)} className={cn("flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-semibold", i === at && "bg-well")}>
                <span className="figures w-10 font-bold text-sky-ink">{spot.code}</span><span className="truncate">{spot.city}</span><span className="ml-auto truncate text-[13px] text-muted">{COUNTRIES[spot.country]?.name}</span>{value?.code === spot.code ? <Check className="size-4" aria-hidden="true" /> : null}
              </li>
            ))}
          </ul>
          <button type="button" onPointerDown={(event) => event.preventDefault()} onClick={() => setOwn({ city: value ? "" : text.trim(), code: "", country: "", zone: Intl.DateTimeFormat().resolvedOptions().timeZone })} className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[14.5px] font-semibold text-muted hover:bg-well hover:text-ink"><Plus className="size-4" aria-hidden="true" />Another place</button>
        </div>
      ) : null}
    </div>
  );
}
