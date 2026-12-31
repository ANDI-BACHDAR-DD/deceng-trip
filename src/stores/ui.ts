import { create } from "zustand";

/** What Chrome hands over when the app can be installed. Not in the DOM types yet. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
/** "ready" means that the browser confirmed every file of the app as stored. */
export type Shell = "checking" | "saving" | "ready" | "unsupported";
type Toast = { id: number; text: string; undo?: () => void };

type Ui = {
  toast: Toast | null;
  install: InstallPromptEvent | null;
  shell: Shell;
  online: boolean;
  say: (text: string, undo?: () => void) => void;
  hush: () => void;
  set: (part: Partial<Pick<Ui, "install" | "shell" | "online">>) => void;
};
let count = 0;
export const useUi = create<Ui>((set) => ({
  toast: null,
  install: null,
  shell: "checking",
  online: true,
  say: (text, undo) => set({ toast: { id: ++count, text, ...(undo ? { undo } : {}) } }),
  hush: () => set({ toast: null }),
  set: (part) => set(part),
}));
