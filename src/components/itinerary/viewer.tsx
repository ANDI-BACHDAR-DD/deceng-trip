"use client";

import { Download, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { openFile } from "@/db/files";
import type { TicketFile } from "@/lib/types";

/** Draws the pages of a PDF by itself. Phones show a PDF inside a page badly or not at all, and never offline. */
async function draw(blob: Blob, into: HTMLElement, alive: () => boolean) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdf.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
  const document_ = await task.promise;
  const width = into.clientWidth;
  for (let number = 1; number <= Math.min(document_.numPages, 30) && alive(); number++) {
    const page = await document_.getPage(number);
    const scale = (width / page.getViewport({ scale: 1 }).width) * Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    canvas.className = "w-full rounded-xl bg-white";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `Page ${number} of ${document_.numPages}`);
    await page.render({ canvas, viewport }).promise;
    if (alive()) into.append(canvas);
  }
  await task.destroy();
}

export function Viewer({ file, onClose }: { file: TicketFile | null; onClose: () => void }) {
  return <Sheet open={file !== null} onClose={onClose} title={file?.name ?? "Ticket"} wide>{file ? <Pages key={file.id} file={file} /> : null}</Sheet>;
}
function Pages({ file }: { file: TicketFile }) {
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"busy" | "ready" | "broken">("busy");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let alive = true;
    let made = "";
    void (async () => {
      const blob = await openFile(file);
      if (!alive) return;
      if (!blob) return setState("broken");
      made = URL.createObjectURL(blob);
      setUrl(made);
      try {
        if (file.type === "application/pdf" && box.current) await draw(blob, box.current, () => alive);
        if (alive) setState("ready");
      } catch {
        if (alive) setState("broken");
      }
    })();
    // At a gate the screen must not go dark while somebody holds it to the scanner.
    let lock: WakeLockSentinel | null = null;
    void navigator.wakeLock?.request("screen").then((held) => { if (alive) lock = held; else void held.release(); }).catch(() => undefined);
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      void lock?.release().catch(() => undefined);
    };
  }, [file]);
  return (
    <>
      {state === "busy" ? <p role="status" className="grid h-40 place-items-center text-muted"><LoaderCircle className="size-7 animate-spin" aria-hidden="true" /><span className="sr-only">Opening the ticket</span></p> : null}
      {state === "broken" ? <p role="alert" className="rounded-2xl border border-rose/50 p-4 text-[14.5px] leading-relaxed">This file can&apos;t be shown. It may be damaged or locked with a password. You can still save it and open it with another app.</p> : null}
      {url && file.type !== "application/pdf" && state !== "broken" ? (
        // eslint-disable-next-line @next/next/no-img-element -- it comes from the memory of this device
        <img src={url} alt={file.name} className="w-full rounded-xl bg-white" onError={() => setState("broken")} />
      ) : null}
      <div ref={box} className="space-y-3" />
      {url ? <Button asChild size="sm" className="mt-4"><a href={url} download={file.name}><Download aria-hidden="true" />Save a copy</a></Button> : null}
    </>
  );
}
