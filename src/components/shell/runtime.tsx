"use client";

import { useEffect } from "react";
import { useRates } from "@/stores/rates";
import { useSync } from "@/stores/sync";
import { useTrips } from "@/stores/trips";
import { useUi, type InstallPromptEvent } from "@/stores/ui";

/** What runs once for the whole app: storage, the service worker, and whether there is a connection. */
export function Runtime() {
  useEffect(() => {
    const { set } = useUi.getState();
    void useRates.getState().boot().then(() => useTrips.getState().boot()).then(() => useSync.getState().boot());
    const offer = (event: Event) => {
      event.preventDefault();
      set({ install: event as InstallPromptEvent });
    };
    const installed = () => set({ install: null });
    const network = () => set({ online: navigator.onLine });
    network();
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") set({ shell: "unsupported" });
    else {
      // The worker becomes active only after it has stored every file, so "ready" is a fact and not a hope.
      navigator.serviceWorker.register("/sw.js").then(
        (registration) => {
          if (!registration.active) set({ shell: "saving" });
          return navigator.serviceWorker.ready.then(() => set({ shell: "ready" }));
        },
        () => navigator.serviceWorker.getRegistration().then((old) => set({ shell: old?.active ? "ready" : "unsupported" })),
      );
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, []);
  return null;
}
