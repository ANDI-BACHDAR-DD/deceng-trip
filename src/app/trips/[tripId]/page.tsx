import { redirect } from "next/navigation";
import { checked, type TripParams } from "./params";

export default async function Page({ params }: TripParams) {
  redirect(`/trips/${checked((await params).tripId)}/itinerary`);
}
