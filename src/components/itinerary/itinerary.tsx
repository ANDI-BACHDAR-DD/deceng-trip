"use client";

import { ClipboardPaste, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { DualClock } from "@/components/trip/dual-clock";
import { JetLag } from "@/components/trip/jetlag";
import { Milestones } from "@/components/trip/milestones";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import type { TicketFile, Trip } from "@/lib/types";
import { ofTrip, useTrips } from "@/stores/trips";
import { EventSheet, type Editing } from "./event-sheet";
import { ImportSheet } from "./import-sheet";
import { isTicket } from "./kinds";
import { Ticket } from "./ticket";
import { inOrder, Timeline } from "./timeline";
import { Viewer } from "./viewer";

type Part = "days" | "tickets" | "tasks";

export function Itinerary({ trip }: { trip: Trip }) {
  const { events: every, files: allFiles, milestones } = useTrips();
  const [part, setPart] = useState<Part>("days");
  const [editing, setEditing] = useState<Editing>(null);
  const [importing, setImporting] = useState(false);
  const [viewing, setViewing] = useState<TicketFile | null>(null);
  const events = useMemo(() => ofTrip(every, trip.id), [every, trip.id]);
  const files = useMemo(() => ofTrip(allFiles, trip.id), [allFiles, trip.id]);
  const tickets = useMemo(() => inOrder(events).filter((event) => isTicket(event, files.filter((file) => file.eventId === event.id).length)), [events, files]);
  const open = ofTrip(milestones, trip.id).filter((step) => !step.done).length;
  const show = (id: string) => {
    setPart("tickets");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`ticket-${id}`)?.scrollIntoView({ block: "center" })));
  };
  const count = (n: number) => (n ? <span className="figures text-[12px] opacity-70">{n}</span> : null);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:items-start lg:gap-10">
      <aside className="space-y-4 lg:sticky lg:top-24 lg:order-2"><DualClock trip={trip} /><JetLag trip={trip} /></aside>
      <div className="min-w-0 lg:order-1">
        <Segmented label="Part of the itinerary" value={part} onChange={setPart} options={[{ value: "days", label: "Days" }, { value: "tickets", label: <>Tickets{count(tickets.length)}</>, name: "Tickets" }, { value: "tasks", label: <>To do{count(open)}</>, name: "To do before you leave" }]} />
        {part === "tasks" ? <div className="mt-7"><Milestones trip={trip} /></div> : (
          <>
            <div className="mt-4 flex gap-2.5"><Button className="flex-1" onClick={() => setImporting(true)}><ClipboardPaste />Paste a booking</Button><Button onClick={() => setEditing({ date: trip.start })}><Plus />Add</Button></div>
            <div className="mt-7">
              {part === "days" ? <Timeline trip={trip} events={events} files={files} onEdit={setEditing} onAdd={(date) => setEditing({ date })} onTicket={(event) => show(event.id)} /> : tickets.length ? (
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{tickets.map((event) => <div key={event.id} id={`ticket-${event.id}`} className="scroll-mt-24"><Ticket event={event} files={files.filter((file) => file.eventId === event.id)} onEdit={() => setEditing(event)} onOpen={setViewing} /></div>)}</div>
              ) : <p className="py-10 text-center text-[15px] leading-relaxed text-muted">No tickets yet. Paste a booking, or add a booking code to something in the plan.</p>}
            </div>
          </>
        )}
      </div>
      <EventSheet trip={trip} editing={editing} onClose={() => setEditing(null)} />
      <ImportSheet trip={trip} open={importing} onClose={() => setImporting(false)} />
      <Viewer file={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}
