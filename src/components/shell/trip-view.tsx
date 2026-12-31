"use client";

import { ChevronLeft, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Lost } from "@/components/app";
import { TripSheet } from "@/components/hub/trip-sheet";
import { Itinerary } from "@/components/itinerary/itinerary";
import { Expenses } from "@/components/expenses/expenses";
import { Survival } from "@/components/survival/survival";
import { Packing } from "@/components/packing/packing";
import { Header } from "@/components/shell/header";
import { Button } from "@/components/ui/button";
import { Go } from "@/components/ui/go";
import { useStage } from "@/hooks/use-trip";
import type { Section } from "@/lib/route";
import { SITE } from "@/lib/site";
import { spanText, stageText } from "@/lib/time";
import type { Trip } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTrips } from "@/stores/trips";
import { TripNav } from "./trip-nav";

const NAMES: Record<Section, string> = { itinerary: "Itinerary", packing: "Packing", expenses: "Expenses", survival: "Survival" };

export function TripView({ id, section }: { id: string; section: Section }) {
  const trip = useTrips((state) => state.trips.find((row) => row.id === id));
  return trip ? <Open trip={trip} section={section} /> : <Lost what="This trip is not on this device" />;
}
function Open({ trip, section }: { trip: Trip; section: Section }) {
  const [editing, setEditing] = useState(false);
  const now = useStage(trip);
  useEffect(() => { document.title = `${NAMES[section]}, ${trip.name} | ${SITE.name}`; }, [section, trip.name]);
  return (
    <>
      <Header><Go href="/" className="-ml-2 flex h-11 min-w-0 items-center gap-1 rounded-xl pr-2 text-[15px] font-bold lg:hidden"><ChevronLeft className="size-5 shrink-0" aria-hidden="true" />Trips</Go><TripNav id={trip.id} section={section} place="header" /></Header>
      <main id="content" className="mx-auto max-w-[1240px] px-4 pt-6 pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-8 lg:pt-10 lg:pb-20">
        <div className="mb-6 flex items-start justify-between gap-3 lg:mb-9">
          <div className="min-w-0"><h1 className="text-[24px] leading-[1.16] font-extrabold lg:text-[34px] lg:leading-[1.12]">{trip.name}</h1><p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[14px] font-semibold text-muted"><span className={cn("figures font-bold", now.state === "over" ? "text-muted" : "text-sky-ink")}>{stageText(now)}</span><span className="figures">{trip.home.code} <span className="font-sans">to</span> {trip.dest.code}</span><span>{spanText(trip.start, trip.end)}</span></p></div>
          <Button size="icon" variant="ghost" className="-mt-1.5 -mr-2" aria-label="Change the trip" onClick={() => setEditing(true)}><Settings2 /></Button>
        </div>
        {section === "itinerary" ? <Itinerary trip={trip} /> : section === "packing" ? <Packing trip={trip} /> : section === "expenses" ? <Expenses trip={trip} /> : <Survival trip={trip} />}
      </main>
      <TripNav id={trip.id} section={section} place="dock" />
      <TripSheet open={editing} trip={trip} onClose={() => setEditing(false)} />
    </>
  );
}
