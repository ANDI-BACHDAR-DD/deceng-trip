"use client";

import { Lost } from "@/components/app";
import { Header } from "@/components/shell/header";
import { TripPass } from "@/components/hub/trip-pass";
import type { Section } from "@/lib/route";
import { useTrips } from "@/stores/trips";

export function TripView({ id }: { id: string; section: Section }) {
  const trip = useTrips((state) => state.trips.find((row) => row.id === id));
  if (!trip) return <Lost what="This trip is not on this device" />;
  return <><Header /><main id="content" className="mx-auto max-w-[1240px] px-4 pt-6 pb-16 lg:px-8"><h1 className="sr-only">{trip.name}</h1><TripPass trip={trip} large onEdit={() => undefined} /></main></>;
}
