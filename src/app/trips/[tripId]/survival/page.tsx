import { checked, type TripParams } from "../params";

export default async function Page({ params }: TripParams) {
  checked((await params).tripId);
  return null;
}
