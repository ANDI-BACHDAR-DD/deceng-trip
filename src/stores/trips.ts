import { create } from "zustand";
import { MILESTONES } from "@/data/presets";
import { samples } from "@/data/samples";
import { readSetting, writeSetting } from "@/db/client";
import { EMPTY, readAll, write, type Change } from "@/db/records";
import { rateOf } from "@/lib/rates";
import { wall } from "@/lib/time";
import type { Everything, Row, Table, Trip } from "@/lib/types";
import { useRates } from "./rates";
import { useUi } from "./ui";

export const newId = (): string => crypto.randomUUID();
const SEEDED = "seeded";

type Trips = Everything & {
  ready: boolean;
  /** False when this browser refuses to store anything, as some do in private windows. */
  safe: boolean;
  boot: () => Promise<void>;
  /** Adds records, or replaces those with the same id. The time of the change is set here. */
  put: <T extends Table>(table: T, rows: readonly Omit<Row<T>, "updatedAt">[]) => void;
  /** Deletes records and offers to bring them back. */
  drop: <T extends Table>(table: T, ids: readonly string[], text?: string) => void;
  dropTrip: (id: string) => void;
  create: (trip: Omit<Trip, "id" | "updatedAt" | "sample" | "archived">) => string;
  /** A new base currency changes what every rate of the trip refers to. */
  rebase: (id: string, base: Trip["base"]) => void;
  addSamples: () => void;
  /** Takes records as they are, from a file or another device, and keeps the time of their last change. */
  take: (data: Partial<Everything>, dropped?: { table: Table; id: string }[]) => Promise<void>;
};

/** Replaces rows with the same id, and appends the others. */
function merge<R extends { id: string }>(rows: readonly R[], next: readonly R[]): R[] {
  const by = new Map(next.map((row) => [row.id, row]));
  const kept = rows.map((row) => { const found = by.get(row.id); by.delete(row.id); return found ?? row; });
  return [...kept, ...by.values()];
}
const CHILDREN = ["events", "items", "expenses", "milestones", "files"] as const;

export const useTrips = create<Trips>((set, get) => {
  function save(changes: readonly Change[], at: number | null) {
    return write(changes, at).then(
      () => { if (!get().safe) set({ safe: true }); },
      () => set({ safe: false }),
    );
  }
  function putRows<T extends Table>(table: T, rows: readonly Row<T>[]) {
    set((state) => ({ [table]: merge(state[table] as Row<T>[], rows) }) as Partial<Trips>);
  }
  function dropRows(table: Table, ids: readonly string[]) {
    const out = new Set(ids);
    set((state) => ({ [table]: (state[table] as { id: string }[]).filter((row) => !out.has(row.id)) }) as Partial<Trips>);
  }
  const put: Trips["put"] = (table, rows) => {
    const now = Date.now();
    const stamped = rows.map((row) => ({ ...row, updatedAt: now })) as unknown as Row<typeof table>[];
    putRows(table, stamped);
    void save([{ table, put: stamped } as unknown as Change], null);
  };
  return {
    ...EMPTY,
    ready: false,
    safe: true,
    async boot() {
      try {
        const [data, seeded] = await Promise.all([readAll(), readSetting(SEEDED)]);
        set({ ...data, ready: true });
        // Only once. Somebody who deleted the samples does not want them back.
        if (!seeded && !data.trips.length) get().addSamples();
        if (!seeded) await writeSetting(SEEDED, true);
      } catch {
        if (!get().trips.length) get().addSamples();
        set({ ready: true, safe: false });
      }
    },
    put,
    drop(table, ids, text) {
      const out = new Set(ids);
      const removed = (get()[table] as Row<typeof table>[]).filter((row) => out.has(row.id));
      if (!removed.length) return;
      dropRows(table, ids);
      void save([{ table, drop: ids } as unknown as Change], Date.now());
      if (text) useUi.getState().say(text, () => put(table, removed));
    },
    dropTrip(id) {
      const state = get();
      const trip = state.trips.find((row) => row.id === id);
      if (!trip) return;
      const children = CHILDREN.map((table) => ({ table, rows: (state[table] as { id: string; tripId: string }[]).filter((row) => row.tripId === id) }));
      const ids = (rows: readonly { id: string }[]) => rows.map((row) => row.id);
      dropRows("trips", [id]);
      for (const { table, rows } of children) dropRows(table, ids(rows));
      void save([{ table: "trips", drop: [id] }, ...children.map(({ table, rows }) => ({ table, drop: ids(rows) }))] as Change[], Date.now());
      useUi.getState().say("Trip deleted", () => {
        put("trips", [trip]);
        for (const { table, rows } of children) put(table, rows as never);
      });
    },
    create(draft) {
      const id = newId();
      put("trips", [{ ...draft, id, sample: false, archived: false }]);
      put("milestones", MILESTONES[draft.kind].map((seed, order) => ({ ...seed, id: newId(), tripId: id, done: false, order })));
      // The browser then does not clean up by itself when the phone runs out of room.
      void navigator.storage?.persist?.().catch(() => false);
      return id;
    },
    rebase(id, base) {
      const { trips, expenses } = get();
      const trip = trips.find((row) => row.id === id);
      if (!trip || trip.base === base) return;
      const cross = rateOf(useRates.getState().rates, trip.base, base);
      put("trips", [{ ...trip, base, budget: null }]);
      put("expenses", expenses.filter((row) => row.tripId === id).map((row) => ({ ...row, rate: row.currency === base ? 1 : row.rate * cross })));
    },
    addSamples() {
      const now = Date.now();
      const today = wall(now, Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta").day;
      for (const sample of samples(today, now, useRates.getState().rates)) void get().take(sample);
    },
    async take(data, dropped = []) {
      const changes: Change[] = [];
      for (const table of ["trips", ...CHILDREN] as const) {
        const rows = data[table];
        const ids = dropped.filter((row) => row.table === table).map((row) => row.id);
        if (ids.length) dropRows(table, ids);
        if (rows?.length) putRows(table, rows as never);
        if (rows?.length || ids.length) changes.push({ table, put: rows ?? [], drop: ids } as unknown as Change);
      }
      if (changes.length) await save(changes, null);
    },
  };
});

/** The records of one trip, in a stable order. */
export const ofTrip = <R extends { tripId: string }>(rows: readonly R[], id: string): R[] => rows.filter((row) => row.tripId === id);
