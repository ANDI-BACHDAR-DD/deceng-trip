"use client";

import { FileText, Image as Picture, Paperclip, PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy";
import { ACCEPT, keepFile } from "@/db/files";
import { KIND_NAMES } from "@/lib/booking";
import { dayText, lasting, moment, zoneName } from "@/lib/time";
import type { TicketFile, TripEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import { ICONS, moves } from "./kinds";

function Cell({ name, value, big = false }: { name: string; value: string; big?: boolean }) {
  return value ? <div className="min-w-0"><dt className="text-[12.5px] font-semibold text-muted">{name}</dt><dd className={cn("mt-0.5 font-bold [overflow-wrap:anywhere]", big ? "figures text-[21px] leading-tight" : "text-[15px] leading-snug")}>{value}</dd></div> : null;
}

/** A ticket the way it lies in a wallet: what the staff asks for is largest, and the code is on the stub. */
export function Ticket({ event, files, onEdit, onOpen }: { event: TripEvent; files: readonly TicketFile[]; onEdit: () => void; onOpen: (file: TicketFile) => void }) {
  const { pass } = event;
  const say = useUi((state) => state.say);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const Icon = ICONS[event.kind];
  const moving = moves(event) && event.from && event.to;
  const start = event.time ? moment(event.date, event.time, event.zone) : null;
  const end = event.endTime && event.endDate ? moment(event.endDate, event.endTime, event.endZone) : null;
  const large = (code: string) => /^[A-Z]{2,4}$/.test(code);
  async function add(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    const wrong = (await Promise.all([...list].slice(0, 6).map((file) => keepFile(file, event.tripId, event.id)))).filter(Boolean);
    setBusy(false);
    say(wrong[0] ?? "Saved on this device, encrypted");
  }
  return (
    <article aria-label={`Ticket: ${event.title}`} className="pass">
      <div className="p-6">
        <div className="flex items-center gap-2.5 text-[14px] font-bold"><Icon className="size-5 text-sky-ink" aria-hidden="true" /><span className="min-w-0 truncate">{pass.carrier || KIND_NAMES[event.kind]}</span><span className="figures ml-auto shrink-0 text-muted">{pass.number}</span></div>
        {moving ? (
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            {[{ stop: event.from!, time: event.time, day: event.date, zone: event.zone, at: start }, { stop: event.to!, time: event.endTime, day: event.endDate, zone: event.endZone, at: end }].map(({ stop, time, day, zone, at }, i) => (
              <div key={i} className={cn("min-w-0", i ? "order-3 text-right" : "order-1")}>
                <p className={cn("font-extrabold", large(stop.code) ? "figures text-[38px] leading-none" : "text-[20px] leading-tight tracking-[-0.03em]")}>{large(stop.code) ? stop.code : stop.name}</p>
                {large(stop.code) ? <p className="mt-1 truncate text-[13px] font-semibold text-muted">{stop.name}</p> : null}
                <p className="figures mt-2.5 text-[20px] font-bold">{time ?? "--:--"}</p>
                <p className="text-[12.5px] text-muted">{day && (i === 0 || day !== event.date) ? `${dayText(day)}, ` : ""}{at ? zoneName(zone, at) : ""}</p>
              </div>
            ))}
            <div className="order-2 text-center" aria-hidden="true"><Icon className={cn("mx-auto size-6 text-sky-ink", event.kind === "flight" && "rotate-45")} />{start && end ? <p className="figures mt-1.5 text-[12px] font-semibold whitespace-nowrap text-muted">{lasting((end - start) / 60_000)}</p> : null}</div>
          </div>
        ) : (
          <>
            <h3 className="mt-4 text-[22px] leading-tight font-extrabold">{event.title}</h3>
            {event.place ? <p className="mt-1 text-[14px] leading-snug text-muted">{event.place}</p> : null}
            <dl className="mt-5 grid grid-cols-2 gap-4"><Cell name={event.kind === "stay" ? "Check-in" : "Starts"} value={`${dayText(event.date)}${event.time ? `, ${event.time}` : ""}`} big />{event.endDate && (event.endTime || event.endDate !== event.date) ? <Cell name={event.kind === "stay" ? "Check-out" : "Ends"} value={`${event.endDate === event.date ? "" : `${dayText(event.endDate)}${event.endTime ? ", " : ""}`}${event.endTime ?? ""}`} big /> : null}</dl>
          </>
        )}
        {pass.seat || pass.gate || pass.terminal || pass.cabin || pass.holder ? <dl className="mt-6 grid grid-cols-3 gap-x-4 gap-y-3.5 border-t border-line pt-5"><Cell name="Seat" value={pass.seat} big /><Cell name="Gate" value={pass.gate} big /><Cell name="Terminal" value={pass.terminal} big /><div className="col-span-3 grid grid-cols-2 gap-4 empty:hidden"><Cell name="Name" value={pass.holder} /><Cell name={event.kind === "stay" ? "Room" : "Class"} value={pass.cabin} /></div></dl> : null}
      </div>
      <div className="p-6 pt-5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><p className="text-[12.5px] font-semibold text-muted">{event.kind === "flight" ? "Booking code (PNR)" : "Booking code"}</p><p className={cn("figures font-extrabold [overflow-wrap:anywhere]", pass.ref.length > 11 ? "text-[19px]" : "text-[28px]", "leading-tight", pass.ref ? "tracking-[0.02em]" : "text-muted")}>{pass.ref || "None"}</p></div>
          {pass.ref ? <CopyButton text={pass.ref} name="Booking code" /> : null}<Button size="icon" variant="ghost" aria-label={`Change ${event.title}`} onClick={onEdit}><PencilLine /></Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {files.map((file) => { const Kind = file.type === "application/pdf" ? FileText : Picture; return <Button key={file.id} size="sm" variant="sky" className="max-w-full" onClick={() => onOpen(file)}><Kind aria-hidden="true" /><span className="truncate">{file.name}</span></Button>; })}
          <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={(change) => { void add(change.target.files); change.target.value = ""; }} />
          <Button size="sm" disabled={busy} onClick={() => input.current?.click()}><Paperclip />{busy ? "Saving" : files.length ? "Add another" : "Add PDF or photo"}</Button>
        </div>
      </div>
    </article>
  );
}
