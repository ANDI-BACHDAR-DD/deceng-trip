import { useMemo } from "react";
import { spent } from "@/lib/settle";
import { stage, wall, type Stage } from "@/lib/time";
import type { Trip } from "@/lib/types";
import { loads, worst, type Load } from "@/lib/weight";
import { ofTrip, useTrips } from "@/stores/trips";
import { useNow } from "./use-now";

/** Today where the person is. */
export function useToday(): string {
  const minute = useNow(60_000);
  return useMemo(() => wall(minute, Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta").day, [minute]);
}
export const useStage = (trip: Trip): Stage => stage(trip.start, trip.end, useToday());

export type Summary = { packed: number; things: number; heaviest: Load | null; spent: number; tickets: number; open: number };
/** How ready a trip is, in a few numbers. */
export function useSummary(trip: Trip): Summary {
  const { items, expenses, events, milestones } = useTrips();
  return useMemo(() => {
    const own = ofTrip(items, trip.id);
    return {
      packed: own.filter((item) => item.packed).length,
      things: own.length,
      heaviest: worst(loads(own, trip.limits)),
      spent: spent(ofTrip(expenses, trip.id), trip.base),
      tickets: ofTrip(events, trip.id).filter((event) => event.pass.ref).length,
      open: ofTrip(milestones, trip.id).filter((step) => !step.done).length,
    };
  }, [items, expenses, events, milestones, trip]);
}
