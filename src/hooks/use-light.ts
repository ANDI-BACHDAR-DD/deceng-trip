import { useSyncExternalStore } from "react";

export type Light = "night" | "day";
export const LIGHT_KEY = "deceng-trip-light";
const CHANGE = "light-change";
const subscribe = (listener: () => void) => {
  window.addEventListener(CHANGE, listener);
  return () => window.removeEventListener(CHANGE, listener);
};
const read = (): Light => (document.documentElement.dataset.light === "day" ? "day" : "night");
export const useLight = (): Light => useSyncExternalStore(subscribe, read, () => "night");
export function setLight(light: Light): void {
  if (light === "day") document.documentElement.dataset.light = "day";
  else delete document.documentElement.dataset.light;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light === "day" ? "#e9f0f8" : "#060912");
  try {
    localStorage.setItem(LIGHT_KEY, light);
  } catch {
    // Without storage the choice lasts until the app is closed.
  }
  window.dispatchEvent(new Event(CHANGE));
}
