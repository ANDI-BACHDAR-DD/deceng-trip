"use client";

import { ImagePlus, Sparkles } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Tick } from "@/components/trip/milestones";
import { Button } from "@/components/ui/button";
import { Area } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { aiReady, askBooking, draftsOf, shrink } from "@/lib/ask";
import { readBooking, type Draft } from "@/lib/booking";
import { dayText } from "@/lib/time";
import { MAX_TEXT } from "@/lib/travel-schema";
import type { Trip } from "@/lib/types";
import { newId, useTrips } from "@/stores/trips";
import { useUi } from "@/stores/ui";
import { ICONS } from "./kinds";

const EXAMPLE = `Booking reference: SAMPL7
Thu, 14 Jan 2027
SQ 953
Jakarta (CGK) Terminal 3 - Singapore (SIN)
Departure 09:35   Arrival 12:25
Seat 41C`;

/** Turns a confirmation mail into a part of the plan. The first try happens on this device, and the AI only on request. */
export function ImportSheet({ trip, open, onClose }: { trip: Trip; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title="Paste a booking" lead="Copy the whole confirmation from your mail: flight, train or hotel. It is read on this device." wide>{open ? <Form trip={trip} onClose={onClose} /> : null}</Sheet>;
}

function Form({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const put = useTrips((state) => state.put);
  const { say, online } = useUi();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState<Draft[] | null>(null);
  const [off, setOff] = useState<ReadonlySet<number>>(new Set());
  const [ai, setAi] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  const input = useRef<HTMLInputElement>(null);
  const setting = useMemo(() => ({ start: trip.start, home: trip.home.zone, dest: trip.dest.zone }), [trip]);
  const later = useDeferredValue(text);
  const own = useMemo(() => readBooking(later, setting), [later, setting]);
  const found = asked ?? own;
  useEffect(() => { void aiReady().then(setAi); }, [online]);
  async function ask(file?: File) {
    setState("busy");
    try {
      const drafts = draftsOf(await askBooking({ start: trip.start, ...(file ? { image: await shrink(file) } : { text: text.slice(0, MAX_TEXT) }) }), setting);
      setAsked(drafts);
      setOff(new Set());
      setState(drafts.length ? "idle" : "The AI found no booking in this");
    } catch (error) {
      setState(error instanceof Error ? error.message : "The AI could not read this");
    }
  }
  const chosen = found.filter((_, i) => !off.has(i));
  function add() {
    put("events", chosen.map((draft) => {
      const { missing, ...event } = draft;
      // What the mail did not say is written down, so that nobody trusts a gap.
      return { ...event, note: missing.length ? `Not in the mail: ${missing.join(", ")}` : "", id: newId(), tripId: trip.id };
    }));
    say(chosen.length === 1 ? "Added to the plan" : `${chosen.length} added to the plan`);
    onClose();
  }
  const known = state !== "idle" && state !== "busy" ? state : null;
  return (
    <div className="space-y-5">
      <Area id="booking-text" label="Text of the confirmation" className="min-h-44 font-mono text-[14px]" value={text} maxLength={40_000} placeholder={EXAMPLE} onChange={(event) => { setText(event.target.value); setAsked(null); setOff(new Set()); setState("idle"); }} />
      {found.length ? (
        <section aria-label="Found" aria-live="polite">
          <h3 className="text-[16px] font-extrabold">{found.length === 1 ? "Found one booking" : `Found ${found.length} bookings`}</h3>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {found.map((draft, i) => {
              const Icon = ICONS[draft.kind];
              return (
                <li key={i}><label className="flex cursor-pointer items-start gap-3.5 py-3.5">
                  <input type="checkbox" className="peer sr-only" checked={!off.has(i)} onChange={() => setOff(new Set(off.has(i) ? [...off].filter((n) => n !== i) : [...off, i]))} /><Tick on={!off.has(i)} />
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[16px] font-bold"><Icon className="size-[18px] shrink-0 text-sky-ink" aria-hidden="true" /><span className="truncate">{draft.from && draft.to ? `${draft.from.code || draft.from.name} to ${draft.to.code || draft.to.name}` : draft.title}</span></span>
                    <span className="mt-1 block text-[14px] leading-relaxed text-muted">{dayText(draft.date, "long")}{draft.time ? <span className="figures"> {draft.time}</span> : null}{draft.endTime || draft.endDate !== null ? <> to {draft.endDate && draft.endDate !== draft.date ? `${dayText(draft.endDate)} ` : ""}<span className="figures">{draft.endTime ?? ""}</span></> : null}{[draft.pass.number, draft.pass.ref && `code ${draft.pass.ref}`, draft.pass.seat && `seat ${draft.pass.seat}`].filter(Boolean).map((part) => `, ${part}`).join("")}</span>
                    {draft.missing.length ? <span className="mt-1 block text-[13.5px] font-semibold text-amber-ink">Not found in the text: {draft.missing.join(", ")}</span> : null}</span>
                </label></li>
              );
            })}
          </ul>
          <Button variant="sky" className="mt-4 w-full" disabled={!chosen.length} onClick={add}>Add {chosen.length === 1 ? "it" : `${chosen.length}`} to the plan</Button>
          <p className="mt-2 text-[13.5px] text-muted">Compare the times with your ticket. You can change everything afterwards.</p>
        </section>
      ) : text.trim().length > 20 ? <p role="status" className="rounded-2xl border border-line bg-well p-4 text-[14.5px] leading-relaxed text-muted">No booking found in this text. It needs a flight number, a train or a check-in date. You can also add it by hand.</p> : null}
      {ai && online ? (
        <section aria-label="AI" className="border-t border-line pt-5">
          <p className="text-[14px] leading-relaxed text-muted">Something missing, or only a screenshot? Gemini by Google can read it. For that, the text or the picture leaves this device.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={state === "busy" || text.trim().length < 20} onClick={() => void ask()}><Sparkles />{state === "busy" ? "Reading" : "Send the text"}</Button><input ref={input} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void ask(file); event.target.value = ""; }} /><Button size="sm" disabled={state === "busy"} onClick={() => input.current?.click()}><ImagePlus />Send a screenshot</Button></div>
        </section>
      ) : null}
      {known ? <p role="alert" className="text-[14px] font-semibold text-rose-ink">{known}</p> : null}
    </div>
  );
}
