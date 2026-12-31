"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { DualClock } from "@/components/trip/dual-clock";
import { NextSteps } from "@/components/trip/milestones";
import { Header } from "@/components/shell/header";
import { Button } from "@/components/ui/button";
import { useToday } from "@/hooks/use-trip";
import type { Trip } from "@/lib/types";
import { useTrips } from "@/stores/trips";
import { Footer } from "./footer";
import { TripPass } from "./trip-pass";
import { TripSheet } from "./trip-sheet";

export function Hub() {
  const trips = useTrips((state) => state.trips);
  const addSamples = useTrips((state) => state.addSamples);
  const today = useToday();
  const [editing, setEditing] = useState<Trip | "new" | null>(null);
  const { ahead, past } = useMemo(() => {
    const over = (trip: Trip) => trip.archived || trip.end < today;
    return {
      // On the way first, then by the day of departure.
      ahead: trips.filter((trip) => !over(trip)).sort((a, b) => a.start.localeCompare(b.start)),
      past: trips.filter(over).sort((a, b) => b.start.localeCompare(a.start)),
    };
  }, [trips, today]);
  const [next, ...later] = ahead;
  const add = <Button variant={next ? "outline" : "sky"} onClick={() => setEditing("new")}><Plus />Create my trip</Button>;
  return (
    <>
      <Header />
      <main id="content" className="mx-auto max-w-[1240px] px-4 pt-6 pb-16 lg:px-8 lg:pt-10">
        <div className="flex items-center justify-between gap-4"><h1 className="text-[28px] leading-none font-extrabold lg:text-[34px]">{next ? "Your trips" : "Where to?"}</h1>{next ? add : null}</div>
        {next ? <div className="mt-6 lg:mt-8"><TripPass trip={next} large onEdit={() => setEditing(next)} /><div className="mt-5 grid gap-5 lg:grid-cols-2"><DualClock trip={next} /><NextSteps trip={next} /></div></div> : (
          <section className="glass mt-6 rounded-3xl p-8 text-center"><p className="mx-auto max-w-[44ch] text-[16px] leading-relaxed text-muted">A trip holds its days, tickets, bags and shared costs. All of it stays on this device and works without a connection.</p><div className="mt-6 flex flex-wrap justify-center gap-2.5">{add}{trips.some((trip) => trip.sample) ? null : <Button variant="ghost" onClick={addSamples}>Show the two samples</Button>}</div></section>
        )}
        {later.length ? <section aria-labelledby="later" className="mt-12"><h2 id="later" className="text-[20px] font-extrabold">Later</h2><div className="mt-4 grid gap-6 lg:grid-cols-2">{later.map((trip) => <TripPass key={trip.id} trip={trip} onEdit={() => setEditing(trip)} />)}</div></section> : null}
        {past.length ? <details className="mt-12 border-y border-line"><summary className="flex min-h-14 cursor-pointer items-center text-[17px] font-extrabold">Archive, {past.length}</summary><div className="grid gap-6 pt-2 pb-8 lg:grid-cols-2">{past.map((trip) => <TripPass key={trip.id} trip={trip} onEdit={() => setEditing(trip)} />)}</div></details> : null}
        <Footer />
      </main>
      <TripSheet open={editing !== null} trip={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
    </>
  );
}
