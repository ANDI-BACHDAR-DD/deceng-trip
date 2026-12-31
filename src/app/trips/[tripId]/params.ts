import { notFound } from "next/navigation";

export type TripParams = { params: Promise<{ tripId: string }> };
/** The server knows no trips. It only refuses an address that can't be one. The app in the layout does the rest. */
export function checked(id: string): string {
  if (!/^[\w-]{1,64}$/.test(id)) notFound();
  return id;
}
