import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const tick = () => {
  now = Math.floor(Date.now() / 1_000) * 1_000;
  for (const listener of listeners) listener();
};
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(tick, 1_000);
    document.addEventListener("visibilitychange", tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    clearInterval(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", tick);
  };
}
/** One clock for the whole app. `step` is how often a part of the page wants to hear from it, in milliseconds. */
export function useNow(step = 1_000): number {
  return useSyncExternalStore(subscribe, () => Math.floor((now || (now = Date.now())) / step) * step, () => 0);
}
