"use client";

import { motion } from "framer-motion";
import { Backpack, CalendarDays, LifeBuoy, ReceiptText } from "lucide-react";
import { Go } from "@/components/ui/go";
import { tripPath, type Section } from "@/lib/route";
import { cn, SPRING } from "@/lib/utils";

const TABS = [{ section: "itinerary", label: "Itinerary", Icon: CalendarDays }, { section: "packing", label: "Packing", Icon: Backpack }, { section: "expenses", label: "Expenses", Icon: ReceiptText }, { section: "survival", label: "Survival", Icon: LifeBuoy }] as const;

/** At the bottom on a phone, where a thumb reaches it, and in the header on a large screen. */
export function TripNav({ id, section, place }: { id: string; section: Section; place: "dock" | "header" }) {
  const dock = place === "dock";
  return (
    <nav aria-label="Parts of the trip" className={dock ? "fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden" : "hidden lg:absolute lg:left-1/2 lg:block lg:-translate-x-1/2"}>
      <ul className={cn(dock ? "mx-auto grid max-w-[560px] grid-cols-4" : "flex gap-1")}>
        {TABS.map(({ section: to, label, Icon }) => {
          const here = to === section;
          return (
            <li key={to}><Go href={tripPath(id, to)} aria-current={here ? "page" : undefined} className={cn("relative flex items-center justify-center font-bold transition-colors", dock ? "h-[66px] flex-col gap-1 text-[12.5px]" : "h-10 gap-2 rounded-xl px-4 text-[14px]", here ? "text-ink" : "text-muted hover:text-ink")}>
              {here ? <motion.span layoutId={`nav-${place}`} transition={SPRING} className={cn("absolute", dock ? "inset-x-6 top-0 h-[3px] rounded-b-full bg-sky" : "inset-0 rounded-xl bg-well ring-1 ring-line")} /> : null}
              <Icon className={cn("relative", dock ? "size-[23px]" : "size-[18px]")} strokeWidth={here ? 2.3 : 1.9} aria-hidden="true" /><span className="relative">{label}</span>
            </Go></li>
          );
        })}
      </ul>
    </nav>
  );
}
