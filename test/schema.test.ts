import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/** The migration runs in a real Postgres, with the two roles and the function that Supabase brings along. */
const [ANNA, BEN] = ["00000000-0000-4000-8000-00000000000a", "00000000-0000-4000-8000-00000000000b"];
let db: PGlite;
const as = async <T>(user: string | null, sql: string, values: unknown[] = []): Promise<T[]> =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.sub', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, values)).rows;
  });

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  await db.exec(readFileSync("supabase/migrations/0001_trips.sql", "utf8"));
  await db.query("insert into auth.users values ($1), ($2)", [ANNA, BEN]);
});
const TABLES = ["itinerary_items", "packing_items", "trip_expenses", "trip_milestones"];
const add = (user: string, table: string, id: string, at: number, data: object = {}) =>
  as(user, `insert into ${table} (id, ${table === "trips" ? "" : "trip_id,"} data, updated_at) values ($1, ${table === "trips" ? "" : "'t1',"} $2, $3) on conflict (owner_id, id) do update set data = excluded.data, updated_at = excluded.updated_at returning id`, [id, JSON.stringify(data), at]);

describe("the optional tables", () => {
  it("make a profile for each new person", async () => {
    expect(await as(ANNA, "select id from profiles")).toEqual([{ id: ANNA }]);
  });
  it("show each person only their own rows", async () => {
    for (const table of ["trips", ...TABLES]) {
      await add(ANNA, table, "t1", 5, { of: "anna" });
      await add(BEN, table, "t1", 5, { of: "ben" });
      expect(await as(ANNA, `select data->>'of' as of from ${table}`)).toEqual([{ of: "anna" }]);
      expect(await as(ANNA, `update ${table} set deleted = true where owner_id = '${BEN}' returning id`)).toEqual([]);
      expect(await as(ANNA, `delete from ${table} where owner_id = '${BEN}' returning id`)).toEqual([]);
      await expect(as(ANNA, `update ${table} set owner_id = '${BEN}' returning id`)).rejects.toThrow(/row-level security|duplicate/);
      await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
    }
    await expect(as(ANNA, `insert into trips (owner_id, id, updated_at) values ('${BEN}', 'x', 1)`)).rejects.toThrow(/row-level security/);
  });
  it("keep the newest change, whichever arrives last", async () => {
    await add(ANNA, "trips", "t2", 100, { v: "new" });
    expect(await add(ANNA, "trips", "t2", 90, { v: "old" })).toEqual([]);
    expect(await as(ANNA, "select data->>'v' as v from trips where id = 't2'")).toEqual([{ v: "new" }]);
    const [first] = await as<{ changed_at: Date }>(ANNA, "select changed_at from trips where id = 't2'");
    await add(ANNA, "trips", "t2", 110, { v: "newest" });
    const [then] = await as<{ changed_at: Date }>(ANNA, "select changed_at from trips where id = 't2'");
    expect(then!.changed_at.getTime()).toBeGreaterThan(first!.changed_at.getTime());
  });
  it("refuse odd ids and oversized rows, and forget a person who leaves", async () => {
    await expect(add(ANNA, "trips", "a b", 1)).rejects.toThrow(/check constraint/);
    await expect(add(ANNA, "packing_items", "big", 1, { text: Array.from({ length: 9_000 }, (_, i) => i.toString(36)).join(" ") })).rejects.toThrow(/check constraint/);
    await db.query("delete from auth.users where id = $1", [BEN]);
    for (const table of ["trips", ...TABLES]) expect((await db.query(`select 1 from ${table} where owner_id = $1`, [BEN])).rows).toEqual([]);
  });
});
