"use client";

import { CloudCheck, CloudOff, Download, LoaderCircle, RefreshCw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { save } from "@/lib/download";
import { newId, useTrips } from "@/stores/trips";
import { useSync } from "@/stores/sync";
import { useUi } from "@/stores/ui";

function Files() {
  const { trips, events, items, expenses, milestones, take, dropTrip } = useTrips();
  const say = useUi((state) => state.say);
  const input = useRef<HTMLInputElement>(null);
  async function open(file: File) {
    const { restore } = await import("@/lib/backup");
    const found = file.size < 20_000_000 ? restore(await file.text().catch(() => ""), Date.now(), newId) : null;
    if (!found) return say("This is no file from Deceng Trip");
    await take(found.data);
    const count = found.data.trips.length;
    say(`${count === 1 ? `${found.data.trips[0]!.name} added` : `${count} trips added`}${found.skipped ? `, ${found.skipped} damaged rows left out` : ""}`, () => found.data.trips.forEach((trip) => dropTrip(trip.id)));
  }
  async function write() {
    const { backup } = await import("@/lib/backup");
    const own = trips.filter((trip) => !trip.sample);
    save(new Blob([backup({ trips, events, items, expenses, milestones }, own.length ? own : trips, Date.now())], { type: "application/json" }), "deceng-trip-backup.json");
  }
  return (
    <section aria-labelledby="copies" className="glass rounded-3xl p-6">
      <h2 id="copies" className="text-[18px] font-extrabold">A copy for safety, or for a friend</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">Save all trips as one file and open it on another phone. Ticket files are not in it.</p>
      <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" disabled={!trips.length} onClick={() => void write()}><Download />Save a copy</Button><input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void open(file); event.target.value = ""; }} /><Button size="sm" onClick={() => input.current?.click()}><Upload />Open a copy</Button></div>
    </section>
  );
}

/** Appears only on a site whose owner connected a database. */
function Account() {
  const { state, email, last, send, verify, signOut, run } = useSync();
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (state === "off") return null;
  const act = async (work: Promise<string | null>, done?: () => void) => {
    setBusy(true);
    const problem = await work.catch(() => "No connection");
    setBusy(false);
    setWrong(problem);
    if (!problem) done?.();
  };
  return (
    <section aria-labelledby="account" className="glass rounded-3xl p-6">
      <h2 id="account" className="text-[18px] font-extrabold">The same trips on every device</h2>
      {email ? (
        <>
          <p role="status" className="mt-2 flex items-center gap-2 text-[14.5px] font-semibold">{state === "busy" ? <LoaderCircle className="size-[18px] animate-spin text-sky-ink" aria-hidden="true" /> : state === "failed" ? <CloudOff className="size-[18px] text-amber-ink" aria-hidden="true" /> : <CloudCheck className="size-[18px] text-mint-ink" aria-hidden="true" />}{state === "busy" ? "Bringing it together" : state === "failed" ? "Did not work. Your trips are safe on this device" : last ? `Up to date since ${new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(last)}` : "Signed in"}</p>
          <p className="mt-1 text-[14px] text-muted">{email}. Ticket files stay on the device where you added them. After signing out, your trips stay here too.</p>
          <div className="mt-4 flex gap-2"><Button size="sm" disabled={state === "busy"} onClick={() => void run()}><RefreshCw />Sync now</Button><Button size="sm" variant="ghost" onClick={() => void signOut()}>Sign out</Button></div>
        </>
      ) : (
        <form noValidate className="mt-2 space-y-3" onSubmit={(event) => { event.preventDefault(); void (sent ? act(verify(address.trim(), code.trim())) : act(send(address.trim()), () => setSent(true))); }}>
          <p className="text-[14px] leading-relaxed text-muted">{sent ? "Open the link in the mail on this device, or type the code from it." : "Optional. You get a mail with a link, and need no password."}</p>
          <Input id="sync-email" type="email" label="Email" autoComplete="email" value={address} wrong={wrong} onChange={(event) => { setAddress(event.target.value); setSent(false); setWrong(null); }} />
          {sent ? <Input id="sync-code" label="Code from the mail" inputMode="numeric" autoComplete="one-time-code" className="figures" value={code} maxLength={10} onChange={(event) => setCode(event.target.value)} /> : null}
          <Button type="submit" size="sm" variant="ink" disabled={busy || !/.+@.+\..+/.test(address) || (sent && code.trim().length < 6)}>{sent ? "Sign in" : "Send me the link"}</Button>
        </form>
      )}
    </section>
  );
}
export function Keep() {
  return <div className="grid gap-5 lg:grid-cols-2 lg:has-[>:only-child]:grid-cols-1"><Files /><Account /></div>;
}
