"use client";

import { Hotel, MapPin, Paperclip, PencilLine, Plus, Ticket as TicketIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { dayText, daysOf, lasting, moment, wall, zoneName } from "@/lib/time";
import type { TicketFile, Trip, TripEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ICONS, isTicket, mapsLink, moves } from "./kinds";

/** By the moment at which it starts, wherever that is. What has no time comes first on its day. */
export const inOrder = (events: readonly TripEvent[]): TripEvent[] => {
  const at = (event: TripEvent) => moment(event.date, event.time ?? "00:00", event.zone);
  return [...events].sort((a, b) => (a.date === b.date ? at(a) - at(b) : a.date.localeCompare(b.date)));
};

function Row({ event, files, state, onEdit, onTicket }: { event: TripEvent; files: number; state: "past" | "now" | "ahead"; onEdit: () => void; onTicket: () => void }) {
  const Icon = ICONS[event.kind];
  const maps = mapsLink(event);
  const start = event.time ? moment(event.date, event.time, event.zone) : null;
  const end = event.endTime && event.endDate ? moment(event.endDate, event.endTime, event.endZone) : null;
  const moving = moves(event);
  const other = event.zone !== event.endZone;
  return (
    <li className={cn("relative grid grid-cols-[52px_1fr] gap-3.5 pb-3.5 sm:grid-cols-[64px_1fr]", state === "past" && "opacity-60")}>
      <div className="pt-[18px] text-right"><p className="figures text-[16px] leading-none font-bold">{event.time ?? "Any"}</p>{start && other ? <p className="mt-1.5 text-[12px] font-semibold text-muted">{zoneName(event.zone, start)}</p> : null}</div>
      <div className={cn("min-w-0 rounded-2xl border bg-glass p-4", state === "now" ? "border-sky" : "border-line")}>
        <div className="flex items-center gap-3">
          <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", moving ? "bg-sky/15 text-sky-ink" : "bg-well text-muted")}><Icon className="size-[19px]" aria-hidden="true" /></span>
          <h4 className="min-w-0 flex-1 text-[16.5px] leading-snug font-bold tracking-[-0.015em]">{event.title}{state === "now" ? <span className="ml-2 rounded-md bg-sky px-1.5 py-0.5 text-[12px] font-bold text-on">Now</span> : null}</h4>
          <Button size="icon" variant="ghost" className="-my-1 -mr-2 shrink-0" aria-label={`Change ${event.title}`} onClick={onEdit}><PencilLine /></Button>
        </div>
        <div className="sm:pl-12">
          {moving && event.from && event.to ? <p className="mt-2 text-[14px] leading-relaxed font-semibold text-muted sm:mt-0.5">{event.from.code ? <span className="figures text-ink">{event.from.code}</span> : event.from.name} to {event.to.code ? <span className="figures text-ink">{event.to.code}</span> : event.to.name}{event.endTime ? <>, arrives <span className="figures text-ink">{event.endTime}</span>{end && other ? ` ${zoneName(event.endZone, end)}` : ""}{event.endDate !== event.date ? ` on ${dayText(event.endDate!)}` : ""}</> : null}{start && end ? <span className="whitespace-nowrap">, {lasting((end - start) / 60_000)}</span> : null}</p> : event.kind === "stay" && event.endDate ? <p className="mt-2 text-[14px] font-semibold text-muted sm:mt-0.5">Until {dayText(event.endDate, "long")}{event.endTime ? <span className="figures"> {event.endTime}</span> : null}</p> : event.endTime ? <p className="mt-2 text-[14px] font-semibold text-muted sm:mt-0.5">Until <span className="figures">{event.endTime}</span></p> : null}
          {event.note ? <p className="mt-1.5 text-[14px] leading-relaxed whitespace-pre-line text-muted">{event.note}</p> : null}
        </div>
        {maps || isTicket(event, files) ? (
          <div className="mt-3 flex flex-wrap gap-2 sm:pl-12">
            {maps ? <Button asChild size="sm"><a href={maps} target="_blank" rel="noreferrer"><MapPin aria-hidden="true" />Maps</a></Button> : null}
            {isTicket(event, files) ? <Button size="sm" onClick={onTicket}><TicketIcon />Ticket{files ? <span className="flex items-center gap-0.5 text-muted"><Paperclip className="!size-3.5" aria-hidden="true" />{files}</span> : null}</Button> : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export function Timeline({ trip, events, files, onEdit, onAdd, onTicket }: { trip: Trip; events: readonly TripEvent[]; files: readonly TicketFile[]; onEdit: (event: TripEvent) => void; onAdd: (date: string) => void; onTicket: (event: TripEvent) => void }) {
  const now = useNow(60_000);
  const sorted = inOrder(events);
  const days = daysOf(trip.start, trip.end);
  // What lies outside the days of the trip is shown as well, so that nothing disappears when the dates change.
  const outside = [...new Set(sorted.map(({ date }) => date).filter((date) => !days.includes(date)))];
  const all = [...days, ...outside].sort();
  const today = wall(now, trip.dest.zone).day;
  const stateOf = (event: TripEvent): "past" | "now" | "ahead" => {
    const start = moment(event.date, event.time ?? "00:00", event.zone);
    const end = event.endTime && event.endDate ? moment(event.endDate, event.endTime, event.endZone) : start + (event.time ? 3_600_000 : 86_400_000);
    return now >= end ? "past" : now >= start && event.kind !== "stay" ? "now" : "ahead";
  };
  return (
    <ol className="space-y-9">
      {all.map((day) => {
        const own = sorted.filter((event) => event.date === day);
        const nights = sorted.filter((event) => event.kind === "stay" && event.date < day && event.endDate && event.endDate > day);
        const leaving = sorted.filter((event) => event.kind === "stay" && event.date < day && event.endDate === day);
        const index = days.indexOf(day);
        return (
          <li key={day} id={`day-${day}`} className="scroll-mt-24">
            <div className="flex items-center justify-between gap-3">
              <h3 className="flex flex-wrap items-baseline gap-x-2.5 text-[20px] font-extrabold">{index < 0 ? "Outside the trip" : `Day ${index + 1}`}<span className="text-[14.5px] font-semibold tracking-normal text-muted">{dayText(day, "long")}</span>{day === today ? <span className="rounded-md bg-sky px-1.5 py-0.5 text-[12px] font-bold tracking-normal text-on">Today</span> : null}</h3>
              <Button size="sm" variant="ghost" aria-label={`Add to ${dayText(day, "long")}`} onClick={() => onAdd(day)}><Plus />Add</Button>
            </div>
            {leaving.map((stay) => <p key={stay.id} className="mt-1 flex items-center gap-2 text-[14px] font-semibold text-muted"><Hotel className="size-4" aria-hidden="true" />Check out of {stay.title}{stay.endTime ? <span className="figures">{stay.endTime}</span> : null}</p>)}
            {own.length ? <ul className="mt-4">{own.map((event) => <Row key={event.id} event={event} files={files.filter((file) => file.eventId === event.id).length} state={stateOf(event)} onEdit={() => onEdit(event)} onTicket={() => onTicket(event)} />)}</ul> : <p className="mt-3 text-[14.5px] text-muted">Nothing planned.</p>}
            {nights.map((stay) => <p key={stay.id} className="mt-1 flex items-center gap-2 text-[14px] font-semibold text-muted"><Hotel className="size-4" aria-hidden="true" />Night at {stay.title}</p>)}
          </li>
        );
      })}
    </ol>
  );
}
