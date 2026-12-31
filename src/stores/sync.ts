import { create } from "zustand";
import { database, readSetting, writeSetting } from "@/db/client";
import { exchangeAll, type Cursor } from "@/lib/sync";
import { useTrips } from "./trips";

const KEY = "sync";
type State = "off" | "signed-out" | "idle" | "busy" | "failed";
type Sync = {
  state: State;
  email: string | null;
  last: number | null;
  boot: () => Promise<void>;
  /** Sends a mail with a link and a code. Gives back what went wrong, or null. */
  send: (email: string) => Promise<string | null>;
  verify: (email: string, code: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  run: () => Promise<void>;
};
const hasCloud = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const load = () => import("@/lib/cloud");
let timer: ReturnType<typeof setTimeout> | undefined;
let quiet = false;

export const useSync = create<Sync>((set, get) => ({
  state: "off",
  email: null,
  last: null,
  async boot() {
    if (!hasCloud) return;
    const { supabase } = await load();
    set({ state: "signed-out" });
    supabase().auth.onAuthStateChange((_, session) => {
      const was = get().email;
      set({ email: session?.user.email ?? null, ...(session ? (was ? {} : { state: "idle" as const }) : { state: "signed-out" as const }) });
      if (new URL(location.href).searchParams.has("code") && session) window.history.replaceState(null, "", location.pathname);
      // The library must not be called from inside its own message.
      if (session && !was) setTimeout(() => void get().run(), 0);
    });
    useTrips.subscribe((now, before) => {
      if (quiet || !now.ready || !get().email) return;
      if (now.trips === before.trips && now.events === before.events && now.items === before.items && now.expenses === before.expenses && now.milestones === before.milestones) return;
      clearTimeout(timer);
      timer = setTimeout(() => void get().run(), 3_000);
    });
    window.addEventListener("online", () => void get().run());
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void get().run(); });
  },
  async send(email) {
    const { supabase } = await load();
    const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
    return error?.message ?? null;
  },
  async verify(email, code) {
    const { supabase } = await load();
    const { error } = await supabase().auth.verifyOtp({ email, token: code, type: "email" });
    return error?.message ?? null;
  },
  async signOut() {
    const { supabase } = await load();
    await supabase().auth.signOut({ scope: "local" });
  },
  async run() {
    if (get().state === "busy" || get().state === "off" || !navigator.onLine) return;
    const { supabase, cloudOf } = await load();
    const user = (await supabase().auth.getSession()).data.session?.user;
    if (!user) return;
    set({ state: "busy" });
    try {
      const stored = (await readSetting(KEY)) as Cursor | undefined;
      const cursor: Cursor = stored?.user === user.id ? stored : { user: user.id, pulled: {}, pushed: 0 };
      const db = await database();
      let gone = await db.getAll("gone");
      const next = await exchangeAll({
        cloud: cloudOf(supabase(), user.id),
        read: () => ({ local: useTrips.getState(), gone }),
        take: async (data, dropped) => {
          quiet = true;
          await useTrips.getState().take(data, dropped);
          quiet = false;
          gone = await db.getAll("gone");
        },
        now: Date.now,
      }, cursor);
      await writeSetting(KEY, next);
      set({ state: "idle", last: Date.now() });
    } catch {
      quiet = false;
      set({ state: "failed" });
    }
  },
}));
