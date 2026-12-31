import { Bus, Car, Footprints, Hotel, Plane, Ship, TrainFront, Utensils, type LucideIcon } from "lucide-react";
import type { EventKind, TripEvent } from "@/lib/types";

export const ICONS: Record<EventKind, LucideIcon> = { flight: Plane, train: TrainFront, bus: Bus, ferry: Ship, car: Car, stay: Hotel, activity: Footprints, food: Utensils };
export const MOVES: readonly EventKind[] = ["flight", "train", "bus", "ferry", "car"];
export const moves = (event: Pick<TripEvent, "kind">): boolean => MOVES.includes(event.kind);

/** Opens the place, or the way between two places, in Google Maps. Phones hand it to the app. */
export function mapsLink(event: Pick<TripEvent, "kind" | "place" | "from" | "to">): string | null {
  const base = "https://www.google.com/maps";
  if ((event.kind === "car" || event.kind === "bus") && event.from?.name && event.to?.name) return `${base}/dir/?api=1&origin=${encodeURIComponent(event.from.name)}&destination=${encodeURIComponent(event.to.name)}`;
  const place = event.place.trim() || event.from?.name;
  return place ? `${base}/search/?api=1&query=${encodeURIComponent(place)}` : null;
}
/** Whether there is anything on it that somebody has to show at a counter. */
export const isTicket = (event: TripEvent, files: number): boolean => files > 0 || Boolean(event.pass.ref || event.pass.seat);
