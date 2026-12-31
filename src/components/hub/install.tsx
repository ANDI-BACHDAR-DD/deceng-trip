"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useUi } from "@/stores/ui";

type Platform = "installed" | "ios" | "other";
function platform(): Platform {
  if (window.matchMedia("(display-mode: standalone)").matches) return "installed";
  // iPads present themselves as Macs, but Macs have no touch screen.
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : "other";
}

/** Shows only where installing is possible. */
export function Install() {
  const install = useUi((state) => state.install);
  const where = useSyncExternalStore(() => () => undefined, platform, (): Platform => "installed");
  if (where === "installed" || (where === "other" && !install)) return null;
  return (
    <section aria-labelledby="install" className="glass rounded-3xl p-6">
      <h2 id="install" className="text-[18px] font-extrabold">Put it on the Home Screen</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">It then opens like any other app, and the phone is less likely to clean up your tickets.</p>
      {where === "ios" ? (
        <ol className="mt-3 space-y-2 text-[14.5px] font-semibold"><li className="flex items-center gap-3"><Share className="size-5 text-muted" aria-hidden="true" />Tap Share in the bar of Safari</li><li className="flex items-center gap-3"><SquarePlus className="size-5 text-muted" aria-hidden="true" />Choose Add to Home Screen</li></ol>
      ) : <Button size="sm" variant="sky" className="mt-4" onClick={() => void install?.prompt().then(() => useUi.getState().set({ install: null }))}><Download />Install app</Button>}
    </section>
  );
}
