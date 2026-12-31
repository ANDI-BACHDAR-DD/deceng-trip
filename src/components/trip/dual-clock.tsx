"use client";

import { Moon } from "lucide-react";
import { useNow } from "@/hooks/use-now";
import { dayText, difference, differenceText, moment, wall, zoneName } from "@/lib/time";
import type { Spot, Trip } from "@/lib/types";
import { cn } from "@/lib/utils";

/** From ten in the evening to seven in the morning most people do not want a call. */
const asleep = (hour: number) => hour >= 22 || hour < 7;

function Face({ spot, at, label }: { spot: Spot; at: number; label: string }) {
  const now = wall(at, spot.zone);
  return (
    <div className="min-w-0">
      <p className="truncate text-[13px] font-semibold text-muted">{label}</p>
      <p className="figures mt-1.5 text-[40px] leading-none font-extrabold min-[400px]:text-[46px]"><time dateTime={`${now.day}T${now.time}`}>{now.time}</time></p>
      <p className="mt-2 truncate text-[13.5px] font-semibold">{spot.city} <span className="text-muted">{zoneName(spot.zone, at)}</span></p>
      <p className="text-[13px] text-muted">{dayText(now.day, "long")}</p>
    </div>
  );
}

/** The clock at home beside the clock at the destination, and the hours at which both are awake. */
export function DualClock({ trip }: { trip: Trip }) {
  const at = useNow();
  const minute = Math.floor(at / 60_000) * 60_000;
  const gap = difference(trip.home.zone, trip.dest.zone, minute);
  const then = difference(trip.home.zone, trip.dest.zone, moment(trip.start, "12:00", trip.dest.zone));
  const there = wall(minute, trip.dest.zone);
  const hour = Number(there.time.slice(0, 2)) + Number(there.time.slice(3)) / 60;
  const both = Array.from({ length: 24 }, (_, i) => i).filter((h) => !asleep(h) && !asleep((((h * 60 - gap) / 60) % 24 + 24) % 24));
  const pad = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;
  // The hours form one block, which may run over midnight.
  const start = both.find((h) => !both.includes((h + 23) % 24)) ?? 0;
  const end = both.find((h) => !both.includes((h + 1) % 24)) ?? 23;
  return (
    <section aria-label="Two clocks" className="glass rounded-3xl p-6">
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <Face spot={trip.home} at={at} label="Home" />
        <p data-testid="offset" className={cn("figures mt-8 rounded-full border border-sky/40 bg-sky/10 px-2.5 py-1 text-[13px] font-bold whitespace-nowrap text-sky-ink", !gap && "font-sans tracking-normal")}>{differenceText(gap)}</p>
        <div className="justify-self-end text-right"><Face spot={trip.dest} at={at} label="Destination" /></div>
      </div>
      {gap ? (
        <div className="mt-6">
          <div className="relative space-y-1" aria-hidden="true">
            {[{ name: trip.home.code, shift: -gap }, { name: trip.dest.code, shift: 0 }].map(({ name, shift }) => (
              <div key={name} className="flex items-center gap-2.5"><span className="figures w-8 text-[12px] font-bold text-muted">{name}</span><div className="flex h-4 flex-1 gap-px overflow-hidden rounded-[5px]">{Array.from({ length: 24 }, (_, i) => <span key={i} className={cn("flex-1", asleep((((i * 60 + shift) / 60) % 24 + 24) % 24) ? "bg-line" : "bg-sky/70")} />)}</div></div>
            ))}
            <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `calc(42px + (100% - 42px) * ${(hour / 24).toFixed(4)})` }} />
          </div>
          <p className="mt-3 flex items-start gap-2 text-[13.5px] leading-relaxed text-muted"><Moon className="mt-1 size-3.5 shrink-0" aria-hidden="true" />{both.length ? `Both awake from ${pad(start)} to ${pad(end + 1)} in ${trip.dest.city}, which is ${pad((((start - gap / 60) % 24) + 24) % 24)} to ${pad((((end + 1 - gap / 60) % 24) + 24) % 24)} at home.` : "There is no hour at which both places are awake."}</p>
          {then !== gap ? <p className="mt-1.5 text-[13.5px] leading-relaxed text-amber-ink">Clocks change before you go. On the first day the difference is {differenceText(then)}.</p> : null}
        </div>
      ) : null}
    </section>
  );
}
