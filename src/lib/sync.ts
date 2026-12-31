import { readRow, SHARED, type Shared } from "./schema";
import type { Everything, Row, Table } from "./types";

/** A row the way the database keeps it. */
export type Remote = { id: string; trip_id?: string; data: unknown; updated_at: number; deleted: boolean; changed_at?: string };
export type Gone = { id: string; table: Table; at: number };
/** The other side. A small interface, so that the rules below can be tested without a server. */
export type Cloud = { pull: (table: Shared, since: string | null) => Promise<Remote[]>; push: (table: Shared, rows: Remote[]) => Promise<void> };
export type Cursor = { user: string; /** The latest arrival that was seen, by the clock of the server. */ pulled: Partial<Record<Shared, string>>; /** The latest own change that was sent, by the clock of this device. */ pushed: number };
type Local = Omit<Everything, "files">;

/** What has to change here because of what happened elsewhere. The newest change wins, for a deletion as well. */
export function incoming(table: Shared, rows: readonly Remote[], local: Local, gone: readonly Gone[]): { put: Row<Shared>[]; drop: string[] } {
  const here = new Map((local[table] as Row<Shared>[]).map((row) => [row.id, row.updatedAt]));
  const left = new Map(gone.map((row) => [row.id, row.at]));
  const put: Row<Shared>[] = [];
  const drop: string[] = [];
  for (const remote of rows) {
    const mine = Math.max(here.get(remote.id) ?? -1, left.get(remote.id) ?? -1);
    if (mine >= remote.updated_at) continue;
    if (remote.deleted) {
      if (here.has(remote.id)) drop.push(remote.id);
      continue;
    }
    const row = readRow(table, { ...(remote.data as object), id: remote.id, updatedAt: remote.updated_at });
    if (row) put.push(row);
  }
  return { put, drop };
}

/** What others don't know yet. Samples are the same everywhere, so they never travel. */
export function outgoing(table: Shared, local: Local, gone: readonly Gone[], since: number): Remote[] {
  const samples = new Set(local.trips.filter((trip) => trip.sample).map((trip) => trip.id));
  const sample = (row: Row<Shared>) => samples.has("tripId" in row ? row.tripId : row.id) || row.id.startsWith("sample-");
  const rows = (local[table] as Row<Shared>[]).filter((row) => row.updatedAt > since && !sample(row)).map((row): Remote => {
    const { id, updatedAt, ...data } = row;
    return { id, ...("tripId" in row ? { trip_id: row.tripId } : {}), data, updated_at: updatedAt, deleted: false };
  });
  const dropped = gone.filter((row) => row.table === table && row.at > since && !row.id.startsWith("sample-")).map((row): Remote => ({ id: row.id, ...(table === "trips" ? {} : { trip_id: "" }), data: {}, updated_at: row.at, deleted: true }));
  return [...rows, ...dropped];
}

type Deps = { cloud: Cloud; read: () => { local: Local; gone: Gone[] }; take: (data: Partial<Everything>, dropped: { table: Table; id: string }[]) => Promise<void>; now: () => number };
/** One round: first listen, then speak. Gives back where the next round starts. */
export async function exchangeAll({ cloud, read, take, now }: Deps, cursor: Cursor): Promise<Cursor> {
  const pulled = { ...cursor.pulled };
  for (const table of SHARED) {
    const rows = await cloud.pull(table, pulled[table] ?? null);
    if (!rows.length) continue;
    const { local, gone } = read();
    const { put, drop } = incoming(table, rows, local, gone);
    if (put.length || drop.length) await take({ [table]: put }, drop.map((id) => ({ table, id })));
    pulled[table] = rows.reduce((last, row) => (row.changed_at && row.changed_at > last ? row.changed_at : last), pulled[table] ?? "");
  }
  // Taken before the rows are read, so that a change made meanwhile goes out with the next round.
  const pushed = now();
  const { local, gone } = read();
  for (const table of SHARED) {
    const rows = outgoing(table, local, gone, cursor.pushed);
    for (let i = 0; i < rows.length; i += 200) await cloud.push(table, rows.slice(i, i + 200));
  }
  return { ...cursor, pulled, pushed };
}
