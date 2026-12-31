"use client";

import { Check, ChevronRight, Plus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { box } from "@/components/ui/field";
import { Go } from "@/components/ui/go";
import { useToday } from "@/hooks/use-trip";
import { tripPath } from "@/lib/route";
import { addDays, dayText, daysBetween } from "@/lib/time";
import { PHASES, type Milestone, type Phase, type Trip } from "@/lib/types";
import { cn, SPRING } from "@/lib/utils";
import { newId, ofTrip, useTrips } from "@/stores/trips";

/** The box that a finger ticks. It is the same for tasks and for things to pack. */
export function Tick({ on, className }: { on: boolean; className?: string }) {
  return <span className={cn("grid size-7 shrink-0 place-items-center rounded-lg border-2 transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky-ink", on ? "border-mint bg-mint text-on" : "border-faint", className)}>{on ? <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={SPRING}><Check className="size-[18px]" strokeWidth={3.4} aria-hidden="true" /></motion.span> : null}</span>;
}

function Step({ step, brief = false }: { step: Milestone; brief?: boolean }) {
  const { put, drop } = useTrips();
  return (
    <li className="group/step flex items-start">
      <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-start gap-3.5 py-2.5">
        <input type="checkbox" className="peer sr-only" checked={step.done} onChange={() => put("milestones", [{ ...step, done: !step.done }])} />
        <Tick on={step.done} />
        <span className="min-w-0 pt-0.5"><span className={cn("block text-[15.5px] leading-snug font-bold", step.done && "text-muted")}>{step.title}</span>{step.detail && !(brief || step.done) ? <span className="mt-0.5 block text-[13.5px] leading-relaxed text-muted">{step.detail}</span> : null}</span>
      </label>
      {brief ? null : <Button size="icon" variant="ghost" className="shrink-0 opacity-60 group-hover/step:opacity-100 focus-visible:opacity-100" aria-label={`Delete ${step.title}`} onClick={() => drop("milestones", [step.id], "Task deleted")}><Trash2 /></Button>}
    </li>
  );
}
const useSteps = (trip: Trip) => ofTrip(useTrips((state) => state.milestones), trip.id).sort((a, b) => b.days - a.days || a.order - b.order);

function When({ trip, days, open }: { trip: Trip; days: Phase; open: number }) {
  const today = useToday();
  const due = addDays(trip.start, -days);
  const left = daysBetween(today, due);
  const now = open > 0 && left <= 0 && today <= trip.end;
  return <p className={cn("text-[13px] font-semibold", now ? "text-amber-ink" : "text-muted")}>{!open ? "Done" : now ? (left < 0 ? `Should be done since ${dayText(due)}` : "Due today") : `By ${dayText(due)}`}</p>;
}

/** What is due next, for the page with all trips. */
export function NextSteps({ trip }: { trip: Trip }) {
  const steps = useSteps(trip);
  const open = steps.filter((step) => !step.done);
  if (!steps.length) return null;
  const phase = open[0]?.days;
  return (
    <section aria-labelledby={`next-${trip.id}`} className="glass flex flex-col rounded-3xl p-6">
      <div className="flex items-baseline justify-between gap-3"><h2 id={`next-${trip.id}`} className="text-[18px] font-extrabold">{phase ? "Before you leave" : "Ready to leave"}</h2><p className="figures text-[14px] font-bold text-muted">{steps.length - open.length}/{steps.length}</p></div>
      {phase ? <><div className="mt-2 flex items-center gap-2.5"><span className="figures rounded-md bg-amber/15 px-1.5 py-0.5 text-[13px] font-bold text-amber-ink">H-{phase}</span><When trip={trip} days={phase} open={1} /></div><ul className="mt-2">{open.filter((step) => step.days === phase).slice(0, 3).map((step) => <Step key={step.id} step={step} brief />)}</ul></> : <p className="mt-2 text-[14.5px] leading-relaxed text-muted">Every task is done.</p>}
      <Go href={tripPath(trip.id)} className="mt-auto flex items-center gap-1 pt-3 text-[14px] font-bold text-sky-ink">All tasks<ChevronRight className="size-4" aria-hidden="true" /></Go>
    </section>
  );
}

/** The whole way to departure, from thirty days before to the last one. */
export function Milestones({ trip }: { trip: Trip }) {
  const steps = useSteps(trip);
  const put = useTrips((state) => state.put);
  const [adding, setAdding] = useState<Phase | null>(null);
  const [title, setTitle] = useState("");
  function add() {
    if (!title.trim() || !adding) return;
    put("milestones", [{ id: newId(), tripId: trip.id, days: adding, title: title.trim(), detail: "", done: false, order: steps.length }]);
    setTitle("");
    setAdding(null);
  }
  return (
    <section aria-label="Before you leave">
      <ol>
        {PHASES.map((days, i) => {
          const own = steps.filter((step) => step.days === days);
          const open = own.filter((step) => !step.done).length;
          const done = own.length > 0 && !open;
          return (
            <li key={days} className="relative grid grid-cols-[56px_1fr] gap-4 pb-7">
              {i < PHASES.length - 1 ? <span className="absolute top-10 bottom-0 left-[27px] w-0.5 bg-line" aria-hidden="true" /> : null}
              <span className={cn("figures relative grid h-9 place-items-center rounded-xl border text-[14px] font-bold", done ? "border-mint bg-mint/15 text-mint-ink" : "border-line-strong bg-solid text-ink")}>H-{days}</span>
              <div className="min-w-0">
                <div className="flex min-h-9 items-center justify-between gap-2"><When trip={trip} days={days} open={open} /><Button size="sm" variant="ghost" className="size-10 px-0" aria-label={`Add a task for H-${days}`} onClick={() => setAdding(adding === days ? null : days)}><Plus /></Button></div>
                {adding === days ? <form className="mt-1 mb-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); add(); }}><input autoFocus aria-label="New task" className={box} value={title} maxLength={120} placeholder="What has to be done" onChange={(event) => setTitle(event.target.value)} /><Button type="submit" variant="ink">Add</Button></form> : null}
                <ul>{own.map((step) => <Step key={step.id} step={step} />)}</ul>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
