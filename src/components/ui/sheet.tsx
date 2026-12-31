"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { cn, SPRING } from "@/lib/utils";
import { Button } from "./button";

/** Comes up from below on a phone, and stands in the middle of a large screen. The foot stays in view. */
export function Sheet({ open, onClose, title, lead, foot, wide = false, children }: { open: boolean; onClose: () => void; title: string; lead?: string; foot?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <AnimatePresence>
        {open ? (
          <Dialog.Portal forceMount>
            <Dialog.Overlay forceMount asChild><motion.div className="fixed inset-0 z-50 bg-black/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }} /></Dialog.Overlay>
            <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
              <Dialog.Content forceMount asChild {...(lead ? {} : { "aria-describedby": undefined })}>
                <motion.div initial={{ y: 48, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 32, opacity: 0 }} transition={SPRING} className={cn("pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-[28px] border border-line bg-solid shadow-(--shade) outline-none sm:max-h-[86dvh] sm:rounded-[28px]", wide ? "sm:max-w-[760px]" : "sm:max-w-[540px]")}>
                  <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
                    <div className="min-w-0"><Dialog.Title className="text-[22px] leading-tight font-extrabold">{title}</Dialog.Title>{lead ? <Dialog.Description className="mt-1 text-[14px] leading-relaxed text-muted">{lead}</Dialog.Description> : null}</div>
                    <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label="Close" className="-mt-1.5 -mr-2"><X /></Button></Dialog.Close>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-6 sm:px-6">{children}</div>
                  {foot ? <div className="flex gap-2 border-t border-line px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">{foot}</div> : null}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        ) : null}
      </AnimatePresence>
    </Dialog.Root>
  );
}
