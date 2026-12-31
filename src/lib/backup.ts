import { readRow, SHARED } from "./schema";
import type { Everything, Row, Trip } from "./types";

const KIND = "deceng-trip";
type Data = Omit<Everything, "files">;

/** One trip or all of them, as a file for a friend or for a safe place. Tickets are left out, and the file says so. */
export function backup(data: Data, trips: readonly Trip[], now: number): string {
  const ids = new Set(trips.map((trip) => trip.id));
  const own = <R extends { tripId: string }>(rows: readonly R[]) => rows.filter((row) => ids.has(row.tripId));
  return JSON.stringify({ kind: KIND, version: 1, savedAt: new Date(now).toISOString(), note: "Ticket files are not in here. They stay on the device where they were added.", trips, events: own(data.events), items: own(data.items), expenses: own(data.expenses), milestones: own(data.milestones) }, null, 1);
}

/**
 * Reads such a file. Rows that make no sense are left out and counted. Everything gets new ids, so that a file can be
 * opened twice, and never writes over a trip that is already here.
 */
export function restore(text: string, now: number, newId: () => string): { data: Data; skipped: number } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null || (raw as { kind?: unknown }).kind !== KIND) return null;
  const data: Data = { trips: [], events: [], items: [], expenses: [], milestones: [] };
  const fresh = new Map<string, string>();
  let skipped = 0;
  for (const table of SHARED) {
    const rows = (raw as Record<string, unknown>)[table];
    for (const value of Array.isArray(rows) ? rows.slice(0, 20_000) : []) {
      const row = readRow(table, value);
      const trip = row && ("tripId" in row ? fresh.get(row.tripId) : newId());
      if (!row || !trip) {
        skipped++;
        continue;
      }
      if (!("tripId" in row)) fresh.set(row.id, trip);
      const next = { ...row, updatedAt: now, ...("tripId" in row ? { id: newId(), tripId: trip } : { id: trip, sample: false }) } as Row<typeof table>;
      (data[table] as Row<typeof table>[]).push(next);
    }
  }
  return data.trips.length ? { data, skipped } : null;
}
