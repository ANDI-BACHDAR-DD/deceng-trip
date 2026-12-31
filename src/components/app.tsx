"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { Mark } from "@/components/logo";
import { Header } from "@/components/shell/header";
import { Runtime } from "@/components/shell/runtime";
import { Toast } from "@/components/shell/toast";
import { Button } from "@/components/ui/button";
import { Go } from "@/components/ui/go";
import { useRoute } from "@/lib/route";
import { SITE } from "@/lib/site";
import { useTrips } from "@/stores/trips";

const Hub = dynamic(() => import("@/components/hub/hub").then((file) => file.Hub), { ssr: false, loading: () => <Opening /> });
const TripView = dynamic(() => import("@/components/shell/trip-view").then((file) => file.TripView), { ssr: false, loading: () => <Opening /> });

/** The same for every address, because the server knows none of the trips. The offline copy of the app is this page. */
function Opening() {
  return (
    <main id="content" data-shell="deceng-trip-shell" className="grid min-h-[70dvh] place-items-center px-6 text-center">
      <div><Mark className="mx-auto size-16" /><h1 className="mt-5 text-[26px] font-extrabold">{SITE.name}</h1><p className="mx-auto mt-1.5 max-w-[34ch] text-[15px] leading-relaxed text-muted">{SITE.tagline}</p></div>
    </main>
  );
}
export function Lost({ what }: { what: string }) {
  return (
    <>
      <Header />
      <main id="content" className="grid min-h-[70dvh] place-items-center px-6 text-center">
        <div><h1 className="text-[30px] font-extrabold">{what}</h1><p className="mx-auto mt-2 max-w-[40ch] text-[15px] leading-relaxed text-muted">Trips are stored on the device where they were made. A link to one does not open it on another device.</p><Button asChild variant="sky" className="mt-6"><Go href="/">Show my trips</Go></Button></div>
      </main>
    </>
  );
}

/** The whole app. It reads the address by itself and asks no server for a page, so it works the same in airplane mode. */
export function App() {
  const route = useRoute();
  const ready = useTrips((state) => state.ready);
  const safe = useTrips((state) => state.safe);
  useEffect(() => {
    if (route.page === "hub") document.title = `${SITE.name}: ${SITE.tagline.toLowerCase()}`;
  }, [route]);
  return (
    <>
      <Runtime />
      {ready && !safe ? <p role="alert" className="bg-amber px-4 py-2.5 text-center text-[14px] font-bold text-on">This browser does not let the app store anything. What you enter is gone when you close it. Private windows often do this.</p> : null}
      {!ready ? <Opening /> : route.page === "hub" ? <Hub /> : route.page === "trip" ? <TripView id={route.id} section={route.section} /> : <Lost what="There is nothing here" />}
      <Toast />
    </>
  );
}
