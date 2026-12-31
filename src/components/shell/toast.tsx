"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { SPRING } from "@/lib/utils";
import { useUi } from "@/stores/ui";

export function Toast() {
  const toast = useUi((state) => state.toast);
  const hush = useUi((state) => state.hush);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(hush, toast.undo ? 7_000 : 3_200);
    return () => clearTimeout(timer);
  }, [toast, hush]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] z-[70] flex justify-center lg:bottom-8">
      <AnimatePresence mode="popLayout">
        {toast ? (
          <motion.div key={toast.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING} className="pointer-events-auto flex max-w-[460px] items-center gap-1 rounded-2xl bg-ink py-1.5 pr-1.5 pl-4 text-[14px] font-bold text-canvas">
            <span className="py-2 pr-2.5">{toast.text}</span>
            {toast.undo ? <button type="button" className="h-10 rounded-xl bg-canvas px-3.5 text-ink" onClick={() => { toast.undo?.(); hush(); }}>Undo</button> : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
