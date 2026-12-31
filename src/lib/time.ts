import type { Clock, Day } from "./types";

const DAY = 86_400_000;
const parse = (day: Day): number => Date.parse(`${day}T00:00:00Z`);
export const isDay = (value: string): value is Day => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parse(value)) && new Date(parse(value)).toISOString().startsWith(value);
export const addDays = (day: Day, count: number): Day => new Date(parse(day) + count * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: Day, to: Day): number => Math.round((parse(to) - parse(from)) / DAY);
/** Every day of a trip, first and last included. */
export const daysOf = (start: Day, end: Day): Day[] => Array.from({ length: Math.max(1, daysBetween(start, end) + 1) }, (_, i) => addDays(start, i));

const readers = new Map<string, Intl.DateTimeFormat>();
function reader(zone: string): Intl.DateTimeFormat {
  let made = readers.get(zone);
  if (!made) {
    made = new Intl.DateTimeFormat("en-CA", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    readers.set(zone, made);
  }
  return made;
}
export function isZone(zone: string): boolean {
  try {
    return Boolean(zone && reader(zone));
  } catch {
    return false;
  }
}

/** What a calendar and a clock on the wall show at a moment in a zone. */
export function wall(at: number, zone: string): { day: Day; time: Clock; seconds: number } {
  const parts = Object.fromEntries(reader(zone).formatToParts(at).map(({ type, value }) => [type, value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}`, seconds: Number(parts.second) };
}

/** Minutes that a zone is ahead of UTC at a moment. Summer time is in it. */
export function offsetAt(at: number, zone: string): number {
  const { day, time, seconds } = wall(at, zone);
  const shown = parse(day) + clockMinutes(time) * 60_000 + seconds * 1_000;
  return Math.round((shown - Math.floor(at / 1_000) * 1_000) / 60_000);
}

export const clockMinutes = (time: Clock): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** The moment at which a wall in a zone shows this day and time. */
export function moment(day: Day, time: Clock, zone: string): number {
  const naive = parse(day) + clockMinutes(time) * 60_000;
  const first = naive - offsetAt(naive, zone) * 60_000;
  // The offset is that of the guess. Near a change to summer time the second look corrects it.
  return naive - offsetAt(first, zone) * 60_000;
}

/** Minutes to add to the clock at home to get the clock at the destination. */
export const difference = (home: string, there: string, at: number): number => offsetAt(at, there) - offsetAt(at, home);

/** -6 hrs, +1 hr, +5:30 hrs, or "same time". */
export function differenceText(minutes: number): string {
  if (minutes === 0) return "same time";
  const size = Math.abs(minutes);
  const [hours, rest] = [Math.floor(size / 60), size % 60];
  return `${minutes < 0 ? "-" : "+"}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""} ${hours === 1 && !rest ? "hr" : "hrs"}`;
}

const NAMES: Record<string, string> = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT", "Asia/Tokyo": "JST", "Asia/Singapore": "SGT", "Asia/Kuala_Lumpur": "MYT", "Asia/Seoul": "KST" };
const CENTRAL = new Set(["Europe/Zurich", "Europe/Berlin", "Europe/Paris", "Europe/Rome", "Europe/Vienna", "Europe/Amsterdam", "Europe/Madrid", "Europe/Brussels"]);
/** The letters that people know a zone by: WIB, CET, CEST. Otherwise the distance to UTC. */
export function zoneName(zone: string, at: number): string {
  const known = NAMES[zone];
  if (known) return known;
  const minutes = offsetAt(at, zone);
  if (CENTRAL.has(zone)) return minutes === 120 ? "CEST" : "CET";
  if (zone === "Europe/London") return minutes === 60 ? "BST" : "GMT";
  const size = Math.abs(minutes);
  return `UTC${minutes < 0 ? "-" : "+"}${Math.floor(size / 60)}${size % 60 ? `:${String(size % 60).padStart(2, "0")}` : ""}`;
}

/** 13 h 20 or 45 min. */
export function lasting(minutes: number): string {
  const whole = Math.max(0, Math.round(minutes));
  if (whole < 60) return `${whole} min`;
  return `${Math.floor(whole / 60)} h${whole % 60 ? ` ${String(whole % 60).padStart(2, "0")}` : ""}`;
}

/** D-14 before a trip, "Day 2 of 7" during it, "Ended" after it. */
export type Stage = { state: "ahead"; days: number } | { state: "on"; day: number; of: number } | { state: "over"; days: number };
export function stage(start: Day, end: Day, today: Day): Stage {
  if (today < start) return { state: "ahead", days: daysBetween(today, start) };
  if (today > end) return { state: "over", days: daysBetween(end, today) };
  return { state: "on", day: daysBetween(start, today) + 1, of: daysBetween(start, end) + 1 };
}
export const stageText = (now: Stage): string => (now.state === "ahead" ? `D-${now.days}` : now.state === "on" ? `Day ${now.day} of ${now.of}` : "Ended");

const shapes = {
  short: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
  long: new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }),
  full: new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
};
export const dayText = (day: Day, shape: keyof typeof shapes = "short"): string => shapes[shape].format(parse(day));
/** 14 to 20 Jan 2027, with as little repetition as possible. */
export function spanText(start: Day, end: Day): string {
  if (start === end) return dayText(start, "full");
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))} to ${dayText(end, "full")}`;
  return `${dayText(start, start.slice(0, 4) === end.slice(0, 4) ? "short" : "full")} to ${dayText(end, "full")}`;
}

/** The day of that name that is closest to a day. 6 is Saturday. */
export function nearest(day: Day, weekday: number): Day {
  const off = (weekday - new Date(parse(day)).getUTCDay() + 7) % 7;
  return addDays(day, off > 3 ? off - 7 : off);
}

/** The first Friday in May that is still ahead: the weekend of the Rinjani 100. */
export function nextRace(today: Day): Day {
  for (let year = Number(today.slice(0, 4)); ; year++) {
    const first = `${year}-05-01`;
    const friday = addDays(first, (5 - new Date(parse(first)).getUTCDay() + 7) % 7);
    if (daysBetween(today, friday) > 1) return friday;
  }
}
