"use client";

import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Area, Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { AIRPORTS } from "@/data/carriers";
import { KIND_NAMES } from "@/lib/booking";
import { addDays, isDay, moment } from "@/lib/time";
import { EVENT_KINDS, NO_PASS, type Pass, type Trip, type TripEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { newId, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { ICONS, moves } from "./kinds";

export type Editing = TripEvent | { date: string } | null;

export function EventSheet({ trip, editing, onClose }: { trip: Trip; editing: Editing; onClose: () => void }) {
  const old = editing && "id" in editing ? editing : null;
  return <Sheet open={editing !== null} onClose={onClose} title={old ? "Change this" : "Add to the plan"} foot={<Button type="submit" form="event-form" variant="sky" className="flex-1">{old ? "Save" : "Add"}</Button>}>{editing ? <Form key={old?.id ?? "new"} trip={trip} old={old} date={editing.date} onClose={onClose} /> : null}</Sheet>;
}

const PASS_FIELDS: readonly { key: keyof Pass; label: string; most: number; stay?: string; hide?: boolean }[] = [{ key: "ref", label: "Booking code", most: 40 }, { key: "carrier", label: "Company", most: 60 }, { key: "number", label: "Number", most: 20, hide: true }, { key: "seat", label: "Seat", most: 30, hide: true }, { key: "gate", label: "Gate", most: 10, hide: true }, { key: "terminal", label: "Terminal", most: 10, hide: true }, { key: "cabin", label: "Class", most: 50, stay: "Room" }, { key: "holder", label: "Name on it", most: 60 }];

function Form({ trip, old, date, onClose }: { trip: Trip; old: TripEvent | null; date: string; onClose: () => void }) {
  const { put, drop, files } = useTrips();
  const say = useUi((state) => state.say);
  const first = date === trip.start && !old;
  const [draft, setDraft] = useState<Omit<TripEvent, "id" | "tripId" | "updatedAt">>(old ?? { kind: "activity", title: "", date, time: null, zone: first ? trip.home.zone : trip.dest.zone, endDate: null, endTime: null, endZone: trip.dest.zone, from: null, to: null, place: "", note: "", pass: NO_PASS });
  const [tried, setTried] = useState(false);
  const change = (part: Partial<typeof draft>) => setDraft((now) => ({ ...now, ...part }));
  const moving = moves(draft);
  const stay = draft.kind === "stay";
  const spots = [trip.home, trip.dest, ...["from", "to"].flatMap((side) => AIRPORTS.get(draft[side as "from" | "to"]?.code ?? "") ?? [])];
  const zones = [...new Set([...spots.map(({ zone }) => zone), draft.zone, draft.endZone])];
  const zoneLabel = (zone: string) => spots.find((spot) => spot.zone === zone)?.city ?? zone.replace(/_/g, " ");
  const end = draft.endTime || stay ? (draft.endDate ?? draft.date) : null;
  const wrong = {
    title: draft.title.trim() || (moving && draft.to?.name) ? null : "Give it a name",
    date: isDay(draft.date) ? null : "Pick a day",
    end: end && isDay(end) && isDay(draft.date) && (end < draft.date || (draft.time && draft.endTime && moment(end, draft.endTime, draft.endZone) < moment(draft.date, draft.time, draft.zone))) ? "This is before the start" : null,
  };
  const shown = (text: string | null) => (tried ? text : null);
  const own = old ? files.filter((file) => file.eventId === old.id) : [];
  function stop(side: "from" | "to", text: string) {
    // "ZRH", "ZRH Zurich" and "Zurich" all work. A known code brings its time zone along.
    const code = /^([A-Za-z]{3})(?:\s+(.*))?$/.exec(text.trim());
    const spot = code ? AIRPORTS.get(code[1]!.toUpperCase()) : undefined;
    const value = text.trim() ? { code: spot && (code![1] === code![1]!.toUpperCase() || draft.kind === "flight") ? spot.code : "", name: "" } : null;
    if (value) value.name = value.code ? code![2]?.trim() || spot!.city : text;
    change({ [side]: value, ...(value?.code && spot ? (side === "from" ? { zone: spot.zone } : { endZone: spot.zone }) : {}) });
  }
  const [from, setFrom] = useState([draft.from?.code, draft.from?.name].filter(Boolean).join(" "));
  const [to, setTo] = useState([draft.to?.code, draft.to?.name].filter(Boolean).join(" "));
  function submit() {
    setTried(true);
    if (Object.values(wrong).some(Boolean)) return;
    const clean = { ...draft, title: draft.title.trim() || `To ${draft.to?.name}`, endDate: end, endZone: draft.endTime ? (moving ? draft.endZone : draft.zone) : draft.zone, ...(moving ? {} : { from: null, to: null }) };
    put("events", [{ ...clean, id: old?.id ?? newId(), tripId: trip.id }]);
    say(old ? "Saved" : "Added to the plan");
    onClose();
  }
  return (
    <form id="event-form" noValidate className="space-y-5" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <div role="radiogroup" aria-label="Kind" className="grid grid-cols-4 gap-2">
        {EVENT_KINDS.map((kind) => { const Icon = ICONS[kind]; const on = draft.kind === kind; return <button key={kind} type="button" role="radio" aria-checked={on} onClick={() => change({ kind, ...(kind === "stay" && !draft.endDate ? { endDate: addDays(draft.date, 1) } : {}) })} className={cn("flex h-[68px] flex-col items-center justify-center gap-1 rounded-2xl border text-[12.5px] font-bold", on ? "border-sky bg-sky/15 text-sky-ink" : "border-line-strong text-muted hover:text-ink")}><Icon className="size-5" aria-hidden="true" />{KIND_NAMES[kind]}</button>; })}
      </div>
      {moving ? <div className="grid grid-cols-2 gap-4"><Input id="event-from" label="From" value={from} maxLength={60} placeholder={draft.kind === "flight" ? "CGK" : "Station or place"} onChange={(event) => { setFrom(event.target.value); stop("from", event.target.value); }} /><Input id="event-to" label="To" value={to} maxLength={60} placeholder={draft.kind === "flight" ? "ZRH" : "Station or place"} onChange={(event) => { setTo(event.target.value); stop("to", event.target.value); }} /></div> : null}
      <Input id="event-title" label="Name" value={draft.title} maxLength={100} wrong={shown(wrong.title)} placeholder={moving ? (draft.to ? `To ${draft.to.name}` : "Optional") : stay ? "Hotel or host" : "What you do"} onChange={(event) => change({ title: event.target.value })} />
      <div className="grid grid-cols-2 gap-4">
        <Input id="event-date" type="date" label={stay ? "Check-in" : "Day"} value={draft.date} wrong={shown(wrong.date)} onChange={(event) => change({ date: event.target.value, ...(draft.endDate && draft.endDate < event.target.value ? { endDate: event.target.value } : {}) })} />
        <Input id="event-time" type="time" label="Time" value={draft.time ?? ""} onChange={(event) => change({ time: event.target.value.slice(0, 5) || null })} />
        <Input id="event-end-date" type="date" label={stay ? "Check-out" : "Last day"} value={draft.endDate ?? (draft.endTime ? draft.date : "")} min={draft.date} wrong={shown(wrong.end)} onChange={(event) => change({ endDate: event.target.value || null })} />
        <Input id="event-end-time" type="time" label={moving ? "Arrives at" : "Until"} value={draft.endTime ?? ""} onChange={(event) => change({ endTime: event.target.value.slice(0, 5) || null })} />
        {zones.length > 1 ? <><Select id="event-zone" label={moving ? "Time there" : "Local time of"} value={draft.zone} onChange={(event) => change({ zone: event.target.value })}>{zones.map((zone) => <option key={zone} value={zone}>{zoneLabel(zone)}</option>)}</Select>{moving ? <Select id="event-end-zone" label="Time on arrival" value={draft.endZone} onChange={(event) => change({ endZone: event.target.value })}>{zones.map((zone) => <option key={zone} value={zone}>{zoneLabel(zone)}</option>)}</Select> : null}</> : null}
      </div>
      <Input id="event-place" label="Address or place, for the map" value={draft.place} maxLength={160} onChange={(event) => change({ place: event.target.value })} />
      <Area id="event-note" label="Note" value={draft.note} maxLength={600} onChange={(event) => change({ note: event.target.value })} />
      <fieldset className="border-t border-line pt-4"><legend className="sr-only">Ticket</legend><p className="mb-3 text-[16px] font-extrabold" aria-hidden="true">Ticket</p><div className="grid grid-cols-2 gap-4">{PASS_FIELDS.filter((field) => !(field.hide && !moving)).map((field) => <Input key={field.key} id={`event-${field.key}`} label={(stay && field.stay) || field.label} value={draft.pass[field.key]} maxLength={field.most} className={field.key === "ref" ? "figures" : undefined} onChange={(event) => change({ pass: { ...draft.pass, [field.key]: event.target.value } })} />)}</div></fieldset>
      {own.length ? <ul className="border-t border-line">{own.map((file) => <li key={file.id} className="flex min-h-12 items-center gap-2 border-b border-line text-[14.5px] font-semibold"><span className="min-w-0 flex-1 truncate">{file.name}</span><Button size="icon" variant="ghost" aria-label={`Remove ${file.name}`} onClick={() => drop("files", [file.id], "File removed")}><X /></Button></li>)}</ul> : null}
      {old ? <Button size="sm" variant="rose" onClick={() => { onClose(); drop("events", [old.id], `${old.title} deleted`); }}><Trash2 />Delete</Button> : null}
    </form>
  );
}
