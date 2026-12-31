"use client";

import { Archive, ArchiveRestore, GraduationCap, Mountain, Palmtree, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { box, Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { COUNTRIES } from "@/data/places";
import { PRESETS, presetFor } from "@/data/presets";
import { fromPreset } from "@/lib/packing";
import { amountInput, readAmount } from "@/lib/money";
import { go, tripPath } from "@/lib/route";
import { daysBetween, isDay } from "@/lib/time";
import { CURRENCIES, type Currency, type Member, type Spot, type Trip, type TripKind } from "@/lib/types";
import { cn } from "@/lib/utils";
import { DEFAULT_LIMITS } from "@/lib/weight";
import { newId, ofTrip, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { PlacePicker } from "./place-picker";

const TILES: readonly { kind: TripKind; name: string; Icon: typeof Mountain }[] = [{ kind: "leisure", name: "Holiday", Icon: Palmtree }, { kind: "study", name: "Study", Icon: GraduationCap }, { kind: "race", name: "Race", Icon: Mountain }];

/** Makes a trip, or changes one. */
export function TripSheet({ trip, open, onClose }: { trip: Trip | null; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={trip ? "Change the trip" : "A new trip"} foot={<Button type="submit" form="trip-form" variant="sky" className="flex-1">{trip ? "Save" : "Create my trip"}</Button>}><Form key={trip?.id ?? "new"} trip={trip} onClose={onClose} /></Sheet>;
}

function Form({ trip, onClose }: { trip: Trip | null; onClose: () => void }) {
  const { create, put, rebase, dropTrip, expenses } = useTrips();
  const say = useUi((state) => state.say);
  const [kind, setKind] = useState<TripKind>(trip?.kind ?? "leisure");
  const [name, setName] = useState(trip?.name ?? "");
  const [home, setHome] = useState<Spot | null>(trip?.home ?? null);
  const [dest, setDest] = useState<Spot | null>(trip?.dest ?? null);
  const [start, setStart] = useState(trip?.start ?? "");
  const [end, setEnd] = useState(trip?.end ?? "");
  const [base, setBase] = useState<Currency>(trip?.base ?? "IDR");
  const [budget, setBudget] = useState(trip?.budget ? amountInput(trip.budget, trip.base) : "");
  const [members, setMembers] = useState<Member[]>(trip?.members ?? [{ id: newId(), name: "" }]);
  const [list, setList] = useState(true);
  const [tried, setTried] = useState(false);
  const amount = budget.trim() ? readAmount(budget, base) : null;
  const wrong = {
    home: home ? null : "Where does the trip start?",
    dest: dest ? null : "Where does it go?",
    start: isDay(start) ? null : "Pick the first day",
    end: !isDay(end) ? "Pick the last day" : isDay(start) && end < start ? "This is before the first day" : isDay(start) && daysBetween(start, end) > 365 ? "A trip can last a year at most" : null,
    budget: budget.trim() && amount === null ? "This is not an amount" : null,
  };
  // Somebody who paid something or owes something can't just vanish from the books.
  const tied = new Set(trip ? ofTrip(expenses, trip.id).flatMap((row) => [row.paidBy, ...(row.split.mode === "equal" ? row.split.among : row.split.mode === "custom" ? Object.keys(row.split.amounts) : row.split.items.flatMap((item) => item.who))]) : []);
  function submit() {
    setTried(true);
    if (Object.values(wrong).some(Boolean) || !home || !dest) return;
    const crew = members.map((member, i) => ({ ...member, name: member.name.trim() || (i ? `Person ${i + 1}` : "Me") }));
    const draft = { name: name.trim() || `${dest.city} ${start.slice(0, 4)}`, kind, home, dest, start, end, members: crew };
    if (trip) {
      rebase(trip.id, base);
      const now = useTrips.getState().trips.find((row) => row.id === trip.id) ?? trip;
      put("trips", [{ ...now, ...draft, base, budget: amount }]);
      say("Trip saved");
      onClose();
    } else {
      const id = create({ ...draft, base, budget: amount, limits: { ...DEFAULT_LIMITS } });
      if (list) put("items", fromPreset(presetFor[kind], []).map((item) => ({ ...item, id: newId(), tripId: id })));
      onClose();
      go(tripPath(id));
    }
  }
  const shown = (text: string | null) => (tried ? text : null);
  return (
    <form id="trip-form" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }} className="space-y-5">
      <div role="radiogroup" aria-label="Kind of trip" className="grid grid-cols-3 gap-2.5">
        {TILES.map(({ kind: value, name: text, Icon }) => <button key={value} type="button" role="radio" aria-checked={kind === value} onClick={() => setKind(value)} className={cn("flex h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border text-[14px] font-bold transition-colors", kind === value ? "border-sky bg-sky/15 text-sky-ink" : "border-line-strong text-muted hover:text-ink")}><Icon className="size-6" aria-hidden="true" />{text}</button>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <PlacePicker label="From" value={home} onChange={setHome} wrong={shown(wrong.home)} />
        <PlacePicker label="To" value={dest} onChange={(spot) => { setDest(spot); const own = spot && !trip ? COUNTRIES[spot.country]?.currency : null; if (own) setBase(own); }} wrong={shown(wrong.dest)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Input id="trip-start" type="date" label="First day" value={start} wrong={shown(wrong.start)} onChange={(event) => { setStart(event.target.value); if (!end || end < event.target.value) setEnd(event.target.value); }} />
        <Input id="trip-end" type="date" label="Last day" value={end} min={start} wrong={shown(wrong.end)} onChange={(event) => setEnd(event.target.value)} />
      </div>
      <Input id="trip-name" label="Name" value={name} maxLength={80} placeholder={dest ? `${dest.city} ${start.slice(0, 4)}`.trim() : "Optional"} onChange={(event) => setName(event.target.value)} />
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-muted">Who comes along</legend>
        <ul className="space-y-2">
          {members.map((member, i) => (
            <li key={member.id} className="flex gap-2">
              <input aria-label={`Person ${i + 1}`} className={box} value={member.name} maxLength={24} placeholder={i ? "Name" : "You"} autoComplete="off" onChange={(event) => setMembers(members.map((row) => (row.id === member.id ? { ...row, name: event.target.value } : row)))} />
              {i ? <Button size="icon" variant="ghost" className="size-12" disabled={tied.has(member.id)} title={tied.has(member.id) ? "Has a part in the expenses" : undefined} aria-label={`Remove ${member.name || `person ${i + 1}`}`} onClick={() => setMembers(members.filter((row) => row.id !== member.id))}><X /></Button> : null}
            </li>
          ))}
        </ul>
        {members.length < 20 ? <Button size="sm" variant="ghost" className="mt-1.5" onClick={() => setMembers([...members, { id: newId(), name: "" }])}><Plus />Add a person</Button> : null}
      </fieldset>
      <div className="grid grid-cols-[116px_1fr] gap-4">
        <Select id="trip-base" label="Settle in" value={base} onChange={(event) => setBase(event.target.value as Currency)}>{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</Select>
        <Input id="trip-budget" label="Budget for everybody" inputMode="decimal" value={budget} wrong={shown(wrong.budget)} placeholder="Optional" onChange={(event) => setBudget(event.target.value)} />
      </div>
      {trip ? null : <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" className="size-5 shrink-0 accent-(--sky)" checked={list} onChange={(event) => setList(event.target.checked)} />Start with the packing list: {PRESETS.find(({ id }) => id === presetFor[kind])!.name.toLowerCase()}</label>}
      {trip ? (
        <div className="flex flex-wrap gap-2 border-t border-line pt-5">
          <Button size="sm" onClick={() => { put("trips", [{ ...trip, archived: !trip.archived }]); say(trip.archived ? "Back among your trips" : "Moved to the archive"); onClose(); }}>{trip.archived ? <ArchiveRestore /> : <Archive />}{trip.archived ? "Take out of the archive" : "Archive"}</Button>
          <Button size="sm" variant="rose" onClick={() => { onClose(); go("/"); dropTrip(trip.id); }}><Trash2 />Delete the trip</Button>
        </div>
      ) : null}
    </form>
  );
}
