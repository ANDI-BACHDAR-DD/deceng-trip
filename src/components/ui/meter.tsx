"use client";

import { motion } from "framer-motion";
import { cn, SPRING } from "@/lib/utils";

const TONES = { mint: "bg-mint", amber: "bg-amber", rose: "bg-rose", sky: "bg-sky" } as const;
export type Tone = keyof typeof TONES;

/** A bar that is full at 1. What goes beyond stays full, and words next to it say how much too much it is. */
export function Meter({ share, tone, label, className, alarm = false }: { share: number; tone: Tone; label: string; className?: string; alarm?: boolean }) {
  const shown = Math.min(1, Math.max(0, share));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown * 100)} aria-valuetext={`${Math.round(share * 100)}%`} className={cn("h-2 overflow-hidden rounded-full bg-line", className)}>
      <motion.div className={cn("h-full origin-left rounded-full", TONES[tone], alarm && "animate-[alarm_1.4s_ease-in-out_infinite]")} initial={{ scaleX: 0 }} animate={{ scaleX: shown }} transition={SPRING} />
    </div>
  );
}
