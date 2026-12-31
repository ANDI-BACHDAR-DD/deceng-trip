import { cn } from "@/lib/utils";

/** The way as an arc, with a plane where the trip stands: 0 at home, 1 when it is over. */
export function RouteLine({ at, className }: { at: number; className?: string }) {
  const t = Math.min(0.93, Math.max(0.07, at));
  const [x, y] = [200 * t, 34 - 4 * 26 * t * (1 - t)];
  const angle = (Math.atan2(-4 * 26 * (1 - 2 * t), 200) * 180) / Math.PI;
  return (
    <svg viewBox="0 0 200 42" className={cn("overflow-visible", className)} aria-hidden="true">
      <path d="M0 34Q100-18 200 34" fill="none" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
      <path d="M0 34Q100-18 200 34" fill="none" stroke="var(--sky)" strokeWidth="2.5" pathLength={1} strokeDasharray={`${t} 1`} strokeLinecap="round" />
      <circle cx="0" cy="34" r="4" fill="var(--sky)" /><circle cx="200" cy="34" r="4" fill="var(--solid)" stroke="var(--faint)" strokeWidth="2" />
      <path d="M11 0c0 1.1-1.2 1.7-2.6 1.7H3.6L-1.6 9h-2.5L-1.6 1.7h-4.6L-8 4.4h-1.9L-8.7 0-9.9-4.4H-8l1.8 2.7h4.6L-4.1-9h2.5l5.2 7.3h4.8C9.8-1.7 11-1.1 11 0Z" transform={`translate(${x} ${y}) rotate(${angle.toFixed(1)}) scale(1.15)`} fill="var(--ink)" stroke="var(--solid)" strokeWidth="1.6" paintOrder="stroke" />
    </svg>
  );
}
