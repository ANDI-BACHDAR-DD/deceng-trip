"use client";

import { ArrowRight, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Go } from "@/components/ui/go";
import { Meter } from "@/components/ui/meter";
import { useStage, useSummary } from "@/hooks/use-trip";
import { money, moneyShort } from "@/lib/money";
import { tripPath } from "@/lib/route";
import { spanText, type Stage } from "@/lib/time";
import type { Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BAGS, excessText, kilos } from "@/lib/weight";
import { RouteLine } from "./route-line";

export const KINDS = { study: "Study abroad", race: "Race", leisure: "Holiday" } as const;
const place = (now: Stage) => (now.state === "ahead" ? 0 : now.state === "over" ? 1 : now.day / (now.of + 1));

/** The countdown on the stub. The number is what counts, so it is the largest thing on the pass. */
function Count({ now, large }: { now: Stage; large: boolean }) {
  const size = large ? "text-[50px] lg:text-[60px]" : "text-[38px]";
  if (now.state === "ahead") return <p className="leading-none"><span className={cn("figures block font-extrabold whitespace-nowrap", size, "leading-[0.95] lg:leading-[0.95]")} data-testid="countdown">D-{now.days}</span><span className="mt-1.5 block text-[13px] font-semibold text-muted">{now.days === 1 ? "Leaves tomorrow" : `${now.days} days to go`}</span></p>;
  if (now.state === "on") return <p className="leading-none"><span className={cn("figures block font-extrabold whitespace-nowrap text-sky-ink", size, "leading-[0.95] lg:leading-[0.95]")} data-testid="countdown">{now.day}<span className="text-[0.45em] text-muted">/{now.of}</span></span><span className="mt-1.5 block text-[13px] font-semibold text-muted">Day {now.day}, on the way</span></p>;
  return <p className="text-[20px] font-extrabold text-muted" data-testid="countdown">Ended</p>;
}

function Readiness({ trip }: { trip: Trip }) {
  const { packed, things, heaviest, spent } = useSummary(trip);
  const over = heaviest?.state === "over";
  const bag = heaviest ? BAGS.find(({ id }) => id === heaviest.bag)! : null;
  const share = trip.budget ? spent / trip.budget : 0;
  const cell = "min-w-0";
  const name = "text-[13px] font-semibold text-muted";
  const value = "figures mt-1 truncate text-[16px] font-bold sm:text-[19px]";
  return (
    <div className="mt-6 grid grid-cols-[0.75fr_1fr_1.25fr] gap-4 border-t border-line pt-5 sm:grid-cols-3 sm:gap-6">
      <div className={cell}><p className={name}>Packed</p><p className={value}>{things ? `${Math.round((packed / things) * 100)}%` : "No list"}</p><Meter share={things ? packed / things : 0} tone="mint" label="Packed" className="mt-2.5" /></div>
      <div className={cell}>
        <p className={name}>{bag?.name ?? "Bags"}</p>
        {heaviest?.limit ? <><p className={cn(value, over && "text-rose-ink", heaviest.state === "near" && "text-amber-ink")}>{over ? excessText(heaviest.excess) : kilos(heaviest.grams)}</p><Meter share={heaviest.share} tone={over ? "rose" : heaviest.state === "near" ? "amber" : "mint"} alarm={over} label={`${bag!.name}, ${over ? "too heavy" : "weight"}`} className="mt-2.5" /></> : <p className={value}>Empty</p>}
      </div>
      <div className={cell}><p className={name}>Spent</p><p className={value} title={money(spent, trip.base)}>{moneyShort(spent, trip.base)}</p>{trip.budget ? <Meter share={share} tone={share > 1 ? "rose" : share > 0.85 ? "amber" : "sky"} label="Share of the budget" className="mt-2.5" /> : null}</div>
    </div>
  );
}

/** A trip as a boarding pass. The largest one is the next to leave. */
export function TripPass({ trip, large = false, onEdit }: { trip: Trip; large?: boolean; onEdit: () => void }) {
  const now = useStage(trip);
  return (
    <article aria-label={trip.name} className={cn("pass", large && "pass-wide")}>
      <div className={cn("p-6", large && "lg:p-8")}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h2 className={cn("font-extrabold", large ? "text-[25px] leading-[1.14] lg:text-[32px] lg:leading-[1.14]" : "text-[20px] leading-[1.18]")}>{trip.name}</h2><p className="mt-1.5 text-[13.5px] font-medium text-muted">{KINDS[trip.kind]}{trip.members.length > 1 ? `, ${trip.members.length} people` : ""}{trip.sample ? ". Sample trip" : ""}</p></div>
          <Button size="icon" variant="ghost" className="-mt-2 -mr-2.5" aria-label={`Change ${trip.name}`} onClick={onEdit}><Settings2 /></Button>
        </div>
        <div className={cn("mt-6 grid grid-cols-[auto_1fr_auto] items-end gap-3 sm:gap-5", large && "lg:mt-9")}>
          {[trip.home, trip.dest].map((spot, i) => (
            <div key={i} className={cn("min-w-0", i ? "order-3 text-right" : "order-1")}><p className={cn("figures font-extrabold", large ? "text-[40px] min-[380px]:text-[48px] lg:text-[72px]" : "text-[34px]", "leading-none min-[380px]:leading-none lg:leading-none")}>{spot.code}</p><p className="mt-1.5 truncate text-[13.5px] font-semibold text-muted">{spot.city}</p></div>
          ))}
          <RouteLine at={place(now)} className="order-2 mx-auto mb-7 w-full max-w-[400px] min-w-0 self-center" />
        </div>
        <Readiness trip={trip} />
      </div>
      <div className={cn("flex items-center justify-between gap-4 px-6 py-5", large && "lg:flex-col lg:items-start lg:p-8")}>
        <div className="min-w-0"><Count now={now} large={large} />{large ? <p className="mt-5 hidden text-[14.5px] leading-relaxed font-semibold lg:block">{spanText(trip.start, trip.end)}</p> : null}<p className={cn("mt-1 text-[13px] leading-snug font-semibold text-muted", large && "lg:hidden")}>{spanText(trip.start, trip.end)}</p></div>
        <Button asChild variant={large ? "sky" : "outline"} size={large ? "md" : "icon"} className={cn(large && "lg:w-full")}><Go href={tripPath(trip.id)} aria-label={`Open ${trip.name}`}>{large ? "Open" : null}<ArrowRight aria-hidden="true" /></Go></Button>
      </div>
    </article>
  );
}
