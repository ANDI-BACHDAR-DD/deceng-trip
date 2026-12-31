"use client";

import { Check, CloudDownload, Moon, Plane, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Go } from "@/components/ui/go";
import { setLight, useLight } from "@/hooks/use-light";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

/** Says whether the phone could be switched to airplane mode now, and whether it is. */
function Offline() {
  const shell = useUi((state) => state.shell);
  const online = useUi((state) => state.online);
  if (shell === "checking" || (shell === "unsupported" && online)) return null;
  const ready = shell === "ready";
  const Icon = !online ? Plane : ready ? Check : CloudDownload;
  return (
    <p role="status" className={cn("flex h-9 items-center gap-1.5 rounded-full px-1 text-[13px] font-bold", !online ? "text-sky-ink" : ready ? "text-mint-ink" : "text-muted")}>
      <Icon className={cn("size-[17px]", !ready && online && "animate-pulse")} strokeWidth={2.6} aria-hidden="true" /><span className="max-[359px]:sr-only">{!online ? "Offline" : ready ? "Offline ready" : "Saving"}</span>
    </p>
  );
}

export function Header({ children }: { children?: ReactNode }) {
  const light = useLight();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-3 px-4 lg:px-8">
        <Go href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 text-[17px] font-extrabold tracking-[-0.04em]" aria-label={`${SITE.name}, all trips`}><Mark className="size-8" /><span className={cn(children && "hidden lg:inline")}>{SITE.name}</span></Go>
        {children}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Offline />
          <Button size="icon" variant="ghost" aria-label={light === "day" ? "Night mode" : "Daylight mode"} title={light === "day" ? "Night mode" : "Daylight mode"} onClick={() => setLight(light === "day" ? "night" : "day")}>{light === "day" ? <Moon /> : <Sun />}</Button>
        </div>
      </div>
    </header>
  );
}
