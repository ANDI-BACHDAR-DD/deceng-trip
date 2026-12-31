import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Expense, Milestone, PackItem, Table, TicketFile, Trip, TripEvent } from "@/lib/types";

/** Everything lives here, on the device. The network is never needed to read or to write. */
export interface TripDB extends DBSchema {
  trips: { key: string; value: Trip };
  events: { key: string; value: TripEvent };
  items: { key: string; value: PackItem };
  expenses: { key: string; value: Expense };
  milestones: { key: string; value: Milestone };
  /** Names and sizes of tickets. Their contents are apart, so that opening the app does not load them all. */
  files: { key: string; value: TicketFile };
  blobs: { key: string; value: { id: string; iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer } };
  /** What was deleted and when, so that a second device deletes it too. */
  gone: { key: string; value: { id: string; table: Table; at: number } };
  settings: { key: string; value: unknown };
}
export const TABLES = ["trips", "events", "items", "expenses", "milestones", "files"] as const satisfies readonly Table[];
export const DB_NAME = "deceng-trip";
export const DB_VERSION = 1;

let connection: Promise<IDBPDatabase<TripDB>> | null = null;
export function database(): Promise<IDBPDatabase<TripDB>> {
  connection ??= openDB<TripDB>(DB_NAME, DB_VERSION, {
    upgrade(db, from) {
      if (from < 1) {
        for (const table of TABLES) db.createObjectStore(table, { keyPath: "id" });
        db.createObjectStore("blobs", { keyPath: "id" });
        db.createObjectStore("gone", { keyPath: "id" });
        db.createObjectStore("settings");
      }
    },
    // A newer version of the app is waiting in another tab. Let it in, and open again when needed.
    blocking() {
      void connection?.then((db) => db.close());
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

export const readSetting = async (key: string): Promise<unknown> => (await database()).get("settings", key);
export const writeSetting = async (key: string, value: unknown): Promise<void> => void (await (await database()).put("settings", value, key));
