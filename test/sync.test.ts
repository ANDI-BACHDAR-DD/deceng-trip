import { describe, expect, it } from "vitest";
import { rinjani, samples, zurich } from "@/data/samples";
import { backup, restore } from "@/lib/backup";
import { cloudOf, supabase } from "@/lib/cloud";
import { readRow, SHARED, type Shared } from "@/lib/schema";
import { exchangeAll, type Cloud, type Cursor, type Gone, type Remote } from "@/lib/sync";
import type { Everything, Row, Table } from "@/lib/types";

type Local = Omit<Everything, "files">;
/** A trip of one's own, made out of a sample. */
const own = (): Local => {
  const text = JSON.stringify(rinjani("2026-12-31", 100)).replaceAll("sample-rinjani", "mine");
  const data = JSON.parse(text) as Everything;
  data.trips[0]!.sample = false;
  return data;
};

describe("the schema", () => {
  it("accepts every record that the app makes", () => {
    for (const data of samples("2026-12-31", 1)) for (const table of SHARED) for (const row of data[table]) expect([row.id, readRow(table, row)]).toEqual([row.id, row]);
  });
  it("refuses what makes no sense", () => {
    const trip = own().trips[0]!;
    for (const bad of [{ ...trip, end: "2020-01-01" }, { ...trip, members: [] }, { ...trip, base: "BTC" }, { ...trip, id: "../x" }, { ...trip, dest: { ...trip.dest, zone: "Mars/Base" } }, null, 7]) expect(readRow("trips", bad)).toBeNull();
    expect(readRow("trips", { ...trip, __proto__: { x: 1 }, extra: "<b>" })).toEqual(trip);
  });
});

describe("a copy as a file", () => {
  let n = 0;
  const id = () => `new-${n++}`;
  it("comes back complete, with new ids, and can be opened twice", () => {
    const data = own();
    const text = backup(data, data.trips, 1);
    const [one, two] = [restore(text, 5, id)!, restore(text, 6, id)!];
    for (const table of SHARED) expect(one.data[table]).toHaveLength(data[table].length);
    expect(one.skipped).toBe(0);
    expect(one.data.trips[0]!.id).not.toBe(two.data.trips[0]!.id);
    expect(one.data.expenses.every((row) => row.tripId === one.data.trips[0]!.id)).toBe(true);
    expect(one.data.expenses[4]!.split).toEqual(data.expenses[4]!.split);
  });
  it("leaves out damaged rows, and is not fooled by other files", () => {
    const data = own();
    const broken = JSON.parse(backup(data, data.trips, 1)) as Local;
    (broken.expenses[0] as { amount: unknown }).amount = "a lot";
    (broken.items[0] as { tripId: string }).tripId = "somewhere";
    expect(restore(JSON.stringify(broken), 1, id)).toMatchObject({ skipped: 2 });
    for (const text of ["", "{}", "[]", '{"kind":"deceng-trip"}', "not json"]) expect(restore(text, 1, id)).toBeNull();
  });
  it("holds only the trips that were chosen", () => {
    const [a, b] = [own(), zurich("2026-12-31", 1)];
    const all = Object.fromEntries(SHARED.map((table) => [table, [...a[table], ...b[table]]])) as unknown as Local;
    expect(restore(backup(all, a.trips, 1), 1, id)!.data.events).toHaveLength(a.events.length);
  });
});

/** A server in memory with the rules of the migration, and devices that talk to it. */
class Server implements Cloud {
  tables = new Map<Shared, Map<string, Remote>>(SHARED.map((table) => [table, new Map()]));
  clock = 0;
  writes = 0;
  pull = async (table: Shared, since: string | null) => [...this.tables.get(table)!.values()].filter((row) => !since || row.changed_at! > since).sort((a, b) => a.changed_at!.localeCompare(b.changed_at!));
  push = async (table: Shared, rows: Remote[]) => {
    for (const row of rows) {
      const old = this.tables.get(table)!.get(row.id);
      this.writes++;
      if (!old || row.updated_at >= old.updated_at) this.tables.get(table)!.set(row.id, structuredClone({ ...row, changed_at: String(++this.clock).padStart(9, "0") }));
    }
  };
}
class Device {
  local: Local = { trips: [], events: [], items: [], expenses: [], milestones: [] };
  gone: Gone[] = [];
  cursor: Cursor = { user: "u", pulled: {}, pushed: 0 };
  constructor(readonly server: Server, readonly time: { now: number }) {}
  put<T extends Shared>(table: T, row: Row<T>) {
    this.local = { ...this.local, [table]: [...(this.local[table] as Row<Shared>[]).filter(({ id }) => id !== row.id), { ...row, updatedAt: ++this.time.now }] };
    this.gone = this.gone.filter(({ id }) => id !== row.id);
  }
  drop(table: Shared, id: string) {
    this.local = { ...this.local, [table]: (this.local[table] as Row<Shared>[]).filter((row) => row.id !== id) };
    this.gone.push({ table, id, at: ++this.time.now });
  }
  async sync() {
    this.cursor = await exchangeAll({
      cloud: this.server, read: () => ({ local: this.local, gone: this.gone }), now: () => this.time.now,
      take: async (data, dropped) => {
        for (const table of SHARED) {
          const out = new Set(dropped.filter((row) => row.table === (table as Table)).map(({ id }) => id));
          const next = (data[table] ?? []) as Row<Shared>[];
          const ids = new Set(next.map(({ id }) => id));
          this.local = { ...this.local, [table]: [...(this.local[table] as Row<Shared>[]).filter(({ id }) => !out.has(id) && !ids.has(id)), ...next] };
        }
      },
    }, this.cursor);
  }
  /** What this device knows, without the order in which it learned it. */
  get state() { return SHARED.flatMap((table) => (this.local[table] as Row<Shared>[]).map((row) => `${table} ${row.id} ${row.updatedAt} ${JSON.stringify(row, Object.keys(row).sort())}`)).sort(); }
}

describe("two devices", () => {
  it("end up with the same trips, whoever changes what", async () => {
    const [server, time] = [new Server(), { now: 1_000 }];
    const [phone, laptop] = [new Device(server, time), new Device(server, time)];
    for (const table of SHARED) for (const row of own()[table]) phone.put(table, row as Row<Shared>);
    await phone.sync();
    await laptop.sync();
    expect(laptop.state).toEqual(phone.state);
    const [item, other] = laptop.local.items;
    phone.put("items", { ...item!, grams: 1 });
    laptop.put("items", { ...item!, grams: 2 });
    laptop.drop("items", other!.id);
    phone.drop("events", phone.local.events[0]!.id);
    await phone.sync(); await laptop.sync(); await phone.sync();
    expect(laptop.state).toEqual(phone.state);
    expect(phone.local.items.find(({ id }) => id === item!.id)!.grams).toBe(2);
    expect(phone.local.items.some(({ id }) => id === other!.id)).toBe(false);
    const before = server.writes;
    await phone.sync(); await laptop.sync();
    expect(server.writes - before).toBeLessThan(5);
  });
  it("agree after hundreds of random changes", async () => {
    let seed = 3;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    const [server, time] = [new Server(), { now: 1_000 }];
    const devices = [new Device(server, time), new Device(server, time), new Device(server, time)];
    const base = own();
    for (let i = 0; i < 600; i++) {
      const device = devices[random(3)]!;
      const table = SHARED[random(SHARED.length)]!;
      const rows = base[table] as Row<Shared>[];
      const row = rows[random(rows.length)]!;
      const kind = random(10);
      if (kind < 6) device.put(table, row);
      else if (kind < 8) { if ((device.local[table] as Row<Shared>[]).some(({ id }) => id === row.id)) device.drop(table, row.id); }
      else await device.sync();
    }
    for (let i = 0; i < 2; i++) for (const device of devices) await device.sync();
    expect(devices[1]!.state).toEqual(devices[0]!.state);
    expect(devices[2]!.state).toEqual(devices[0]!.state);
  });
  it("never send the samples, and never take a damaged row", async () => {
    const [server, time] = [new Server(), { now: 1_000 }];
    const phone = new Device(server, time);
    phone.local = zurich("2026-12-31", 1_000);
    phone.drop("trips", "sample-zurich");
    await phone.sync();
    expect(server.writes).toBe(0);
    await server.push("items", [{ id: "x", trip_id: "t", data: { name: 5 }, updated_at: 9_999, deleted: false }]);
    await phone.sync();
    expect(phone.local.items.some(({ id }) => id === "x")).toBe(false);
  });
});

describe("the requests to Supabase", () => {
  it("ask for what is new, and send trips with their columns", async () => {
    const calls: { url: URL; method: string; body: unknown }[] = [];
    const client = supabase({ url: "https://x.supabase.co", key: "k", fetch: async (input, init) => { calls.push({ url: new URL(String(input)), method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null }); return Response.json([]); } });
    const cloud = cloudOf(client, "me");
    await cloud.pull("events", "2027-01-01T00:00:00Z");
    expect([calls[0]!.url.pathname, calls[0]!.url.searchParams.get("changed_at"), calls[0]!.url.searchParams.get("order")]).toEqual(["/rest/v1/itinerary_items", "gt.2027-01-01T00:00:00Z", "changed_at.asc,id.asc"]);
    const trip = own().trips[0]!;
    await cloud.push("trips", [{ id: "a", data: trip, updated_at: 1, deleted: false }, { id: "b", data: {}, updated_at: 2, deleted: true }]);
    expect(calls[1]!.url.searchParams.get("on_conflict")).toBe("owner_id,id");
    expect(calls[1]!.body).toMatchObject([{ id: "a", owner_id: "me", name: trip.name, base_currency: "IDR", start_date: trip.start }]);
    expect(calls[2]!.body).toEqual([{ id: "b", owner_id: "me", data: {}, updated_at: 2, deleted: true }]);
  });
});
