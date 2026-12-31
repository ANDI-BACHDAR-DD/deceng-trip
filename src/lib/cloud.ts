import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Shared } from "./schema";
import type { Cloud, Remote } from "./sync";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** Without both values there is no account, no sign-in and no trace of either in the app. */
export const hasCloud = Boolean(url && key);

const NAMES: Record<Shared, string> = { trips: "trips", events: "itinerary_items", items: "packing_items", expenses: "trip_expenses", milestones: "trip_milestones" };
const PAGE = 500;

let made: SupabaseClient | null = null;
export function supabase(options?: { fetch: typeof fetch; url: string; key: string }): SupabaseClient {
  if (options) return createClient(options.url, options.key, { auth: { persistSession: false }, global: { fetch: options.fetch } });
  made ??= createClient(url!, key!, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true, storageKey: "deceng-trip-session" } });
  return made;
}

type TripData = { name?: string; kind?: string; start?: string; end?: string; base?: string };
export function cloudOf(client: SupabaseClient, owner: string): Cloud {
  return {
    async pull(table, since) {
      const all: Remote[] = [];
      for (let from = 0; ; from += PAGE) {
        let query = client.from(NAMES[table]).select("id, data, updated_at, deleted, changed_at").order("changed_at").order("id").range(from, from + PAGE - 1);
        if (since) query = query.gt("changed_at", since);
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        all.push(...(data as Remote[]));
        if (data.length < PAGE) return all;
      }
    },
    async push(table, rows) {
      const sent = rows.map((row) => {
        if (table !== "trips") return { ...row, owner_id: owner };
        // Some columns stand on their own, so that the table can be read without the app.
        const { name, kind, start, end, base } = row.data as TripData;
        return { ...row, owner_id: owner, ...(row.deleted ? {} : { name, kind, start_date: start, end_date: end, base_currency: base }) };
      });
      // Rows of one request must have the same columns, so deletions of trips travel apart.
      for (const group of [sent.filter((row) => !row.deleted), sent.filter((row) => row.deleted)]) {
        if (!group.length) continue;
        const { error } = await client.from(NAMES[table]).upsert(group, { onConflict: "owner_id,id" });
        if (error) throw new Error(error.message);
      }
    },
  };
}
