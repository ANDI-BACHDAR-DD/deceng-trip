"use client";

import { motion } from "framer-motion";
import { RadioGroup } from "radix-ui";
import { useId, type ReactNode } from "react";
import { cn, SPRING } from "@/lib/utils";

/** One choice out of a few, all of them in view. */
export function Segmented<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (value: T) => void; options: readonly { value: T; label: ReactNode; name?: string }[]; className?: string }) {
  const id = useId();
  return (
    <RadioGroup.Root aria-label={label} value={value} onValueChange={(next) => onChange(next as T)} className={cn("relative grid auto-cols-[minmax(0,1fr)] grid-flow-col rounded-2xl border border-line bg-well p-1", className)}>
      {options.map((option) => (
        <RadioGroup.Item key={option.value} value={option.value} aria-label={option.name} className={cn("relative h-10 rounded-xl px-1 text-[13.5px] max-[359px]:text-[12.5px] font-bold transition-colors", value === option.value ? "text-canvas" : "text-muted hover:text-ink")}>
          {value === option.value ? <motion.span layoutId={`${id}-thumb`} transition={SPRING} className="absolute inset-0 rounded-xl bg-ink" /> : null}
          <span className="relative flex items-center justify-center gap-1.5">{option.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
