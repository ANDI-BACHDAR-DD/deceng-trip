import { create } from "zustand";
import { readSetting, writeSetting } from "@/db/client";
import { isRates, SHIPPED, type Rates } from "@/lib/rates";
import type { Currency } from "@/lib/types";

const KEY = "rates";
type Store = {
  rates: Rates;
  busy: boolean;
  boot: () => Promise<void>;
  /** Asks this site for the rates of today. Says whether it worked. */
  refresh: () => Promise<boolean>;
  /** The rate of the exchange office counts more than that of a bank in Frankfurt. */
  setOwn: (currency: Currency, perEuro: number, day: string) => void;
};
export const useRates = create<Store>((set, get) => {
  const keep = (rates: Rates) => {
    set({ rates });
    void writeSetting(KEY, rates).catch(() => undefined);
  };
  return {
    rates: SHIPPED,
    busy: false,
    async boot() {
      const stored = await readSetting(KEY).catch(() => null);
      if (isRates(stored) && (stored.own || stored.day > SHIPPED.day)) set({ rates: stored });
    },
    async refresh() {
      if (get().busy) return false;
      set({ busy: true });
      try {
        const response = await fetch("/api/rates", { signal: AbortSignal.timeout(8_000) });
        const found: unknown = response.ok ? await response.json() : null;
        if (!isRates(found)) return false;
        keep(found);
        return true;
      } catch {
        return false;
      } finally {
        set({ busy: false });
      }
    },
    setOwn(currency, perEuro, day) {
      const { rates } = get();
      const next = { day, own: true, perEuro: { ...rates.perEuro, [currency]: perEuro } };
      if (currency !== "EUR" && isRates(next)) keep(next);
    },
  };
});
