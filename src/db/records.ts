import type { Everything, Row, Table } from "@/lib/types";
import { database, TABLES } from "./client";

export const EMPTY: Everything = { trips: [], events: [], items: [], expenses: [], milestones: [], files: [] };

export async function readAll(): Promise<Everything> {
  const db = await database();
  const tx = db.transaction(TABLES);
  const [trips, events, items, expenses, milestones, files] = await Promise.all([tx.objectStore("trips").getAll(), tx.objectStore("events").getAll(), tx.objectStore("items").getAll(), tx.objectStore("expenses").getAll(), tx.objectStore("milestones").getAll(), tx.objectStore("files").getAll()]);
  await tx.done;
  return { trips, events, items, expenses, milestones, files };
}

export type Change = { [T in Table]: { table: T; put?: readonly Row<T>[]; drop?: readonly string[] } }[Table];
/** Writes all changes or none of them. `at` is the time of a deletion, null when it should leave no trace. */
export async function write(changes: readonly Change[], at: number | null): Promise<void> {
  const db = await database();
  const tx = db.transaction([...TABLES, "blobs", "gone"], "readwrite");
  const gone = tx.objectStore("gone");
  for (const change of changes) {
    const store = tx.objectStore(change.table);
    for (const row of change.put ?? []) {
      void store.put(row as never);
      void gone.delete(row.id);
    }
    for (const id of change.drop ?? []) {
      void store.delete(id);
      if (at !== null) void gone.put({ id, table: change.table, at });
    }
  }
  await tx.done;
}
