import { usePathname } from "next/navigation";
import { useMemo } from "react";

export const SECTIONS = ["itinerary", "packing", "expenses", "survival"] as const;
export type Section = (typeof SECTIONS)[number];
export type Route = { page: "hub" } | { page: "trip"; id: string; section: Section } | { page: "lost" };

/** The page that an address asks for. Read in the browser, because only the browser knows the trips. */
export function readRoute(path: string): Route {
  const [first, id, section, ...rest] = path.split("/").filter(Boolean);
  if (!first) return { page: "hub" };
  if (first !== "trips" || rest.length) return { page: "lost" };
  if (!id) return { page: "hub" };
  const found = section ? SECTIONS.find((name) => name === section) : "itinerary";
  if (!found) return { page: "lost" };
  try {
    return { page: "trip", id: decodeURIComponent(id), section: found };
  } catch {
    return { page: "lost" };
  }
}
export function useRoute(): Route {
  const path = usePathname();
  return useMemo(() => readRoute(path), [path]);
}
export const tripPath = (id: string, section: Section = "itinerary"): string => `/trips/${encodeURIComponent(id)}/${section}`;

/** Changes the page without asking the server, so it works the same with and without a connection. */
export function go(path: string, replace = false): void {
  if (path === location.pathname) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", path);
  window.scrollTo(0, 0);
}
