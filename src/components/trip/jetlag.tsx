import { difference, moment } from "@/lib/time";
import type { Trip } from "@/lib/types";

const SOURCE = "https://www.cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html";

/** Hours of the way that the body clock has to go, the short way round, and how long that takes. */
export function jetlag(trip: Trip): { hours: number; west: boolean; days: number } | null {
  let gap = difference(trip.home.zone, trip.dest.zone, moment(trip.start, "12:00", trip.dest.zone)) / 60;
  if (gap > 12) gap -= 24;
  if (gap < -12) gap += 24;
  const hours = Math.abs(gap);
  // Below three hours most people notice little.
  if (hours < 3) return null;
  const west = gap < 0;
  return { hours, west, days: Math.ceil(hours / (west ? 1.5 : 1)) };
}

export function JetLag({ trip }: { trip: Trip }) {
  const lag = jetlag(trip);
  if (!lag) return null;
  return (
    <details className="glass rounded-3xl px-6">
      <summary className="flex min-h-16 cursor-pointer items-center justify-between gap-3 text-[16px] font-extrabold">Jet lag<span className="text-[13.5px] font-semibold text-muted">about {lag.days} days to adjust</span></summary>
      <div className="pb-6 text-[14.5px] leading-relaxed text-muted">
        <p>{trip.dest.city} is {lag.hours} hours {lag.west ? "behind" : "ahead"}. The body follows by about {lag.west ? "an hour and a half" : "one hour"} a day going {lag.west ? "west" : "east"}.</p>
        <ul className="mt-2.5 list-disc space-y-1.5 pl-5 marker:text-faint">
          <li>Three days before you leave, go to bed {lag.west ? "later" : "earlier"} each evening, by half an hour to an hour.</li>
          <li>Set your watch on the plane. Eat and sleep by the new time.</li>
          <li>On the first days, look for daylight in the {lag.west ? "afternoon and early evening" : "morning"}.</li>
          <li>Plan nothing important for the first two days, if you can.</li>
        </ul>
        <p className="mt-2.5 text-[13px]">After the <a href={SOURCE} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">CDC Yellow Book, 2026</a>.</p>
      </div>
    </details>
  );
}
