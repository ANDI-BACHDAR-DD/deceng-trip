import { z } from "zod";
import { CATEGORIES, CURRENCIES, EVENT_KINDS, PHASES, type Everything, type Table } from "./types";
import { isDay, isZone } from "./time";

/** The shape of every record, for whatever comes in from a file or from another device. Nothing unknown gets through. */
const id = z.string().regex(/^[\w-]{1,64}$/);
const text = (most: number) => z.string().max(most);
const day = z.string().refine(isDay);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const zone = z.string().max(60).refine(isZone);
const amount = z.number().int().min(-1e13).max(1e13);
const at = z.number().int().min(0).max(8.64e15);
const kept = { id, updatedAt: at };
const child = { ...kept, tripId: id };
const spot = z.object({ code: z.string().regex(/^[A-Z]{3}$/), city: text(60), country: text(2), zone });
const stop = z.object({ code: text(8), name: text(120) });

export const SCHEMAS = {
  trips: z.object({
    ...kept, name: text(120), kind: z.enum(["study", "race", "leisure"]), home: spot, dest: spot, start: day, end: day, base: z.enum(CURRENCIES), budget: amount.nullable(),
    members: z.array(z.object({ id, name: text(40) })).min(1).max(20), limits: z.object({ cabin: z.number().positive().max(1e6), checked: z.number().positive().max(1e6), vest: z.number().positive().max(1e6) }), sample: z.boolean(), archived: z.boolean(),
  }).refine((trip) => trip.end >= trip.start),
  events: z.object({
    ...child, kind: z.enum(EVENT_KINDS), title: text(200), date: day, time: clock.nullable(), zone, endDate: day.nullable(), endTime: clock.nullable(), endZone: zone, from: stop.nullable(), to: stop.nullable(), place: text(300), note: text(2_000),
    pass: z.object({ ref: text(80), carrier: text(120), number: text(60), seat: text(80), gate: text(20), terminal: text(20), cabin: text(120), holder: text(120) }),
  }),
  items: z.object({ ...child, name: text(120), category: text(60), bag: z.enum(["cabin", "checked", "vest", "worn"]), grams: z.number().int().min(0).max(1e6).nullable(), quantity: z.number().int().min(1).max(999), packed: z.boolean(), must: z.boolean(), order: z.number().int().min(-1e6).max(1e6) }),
  expenses: z.object({
    ...child, kind: z.enum(["expense", "payment"]), title: text(200), category: z.enum(CATEGORIES), date: day, amount, currency: z.enum(CURRENCIES), rate: z.number().positive().max(1e9), paidBy: id,
    split: z.discriminatedUnion("mode", [z.object({ mode: z.literal("equal"), among: z.array(id).max(20) }), z.object({ mode: z.literal("custom"), amounts: z.record(id, amount) }), z.object({ mode: z.literal("items"), items: z.array(z.object({ id, name: text(120), amount, who: z.array(id).max(20) })).max(200) })]),
  }),
  milestones: z.object({ ...child, days: z.union([z.literal(PHASES[0]), z.literal(PHASES[1]), z.literal(PHASES[2]), z.literal(PHASES[3])]), title: text(200), detail: text(1_000), done: z.boolean(), order: z.number().int().min(-1e6).max(1e6) }),
} as const;
export type Shared = keyof typeof SCHEMAS;
/** Everything except the files, which stay where they are. */
export const SHARED = Object.keys(SCHEMAS) as Shared[];
export const isShared = (table: Table): table is Shared => table in SCHEMAS;
export function readRow<T extends Shared>(table: T, value: unknown): Everything[T][number] | null {
  const read = SCHEMAS[table].safeParse(value);
  return read.success ? (read.data as Everything[T][number]) : null;
}
