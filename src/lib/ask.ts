import { AIRPORTS } from "@/data/carriers";
import type { Draft, Setting } from "./booking";
import { addDays } from "./time";
import { bookingSchema, receiptSchema, type Ask, type FoundBooking, type FoundReceipt } from "./travel-schema";
import type { Stop } from "./types";

let ready: Promise<boolean> | null = null;
/** Whether the site offers the AI. Asked once, and again after a failure. */
export function aiReady(): Promise<boolean> {
  ready ??= fetch("/api/ai/parse-travel", { signal: AbortSignal.timeout(6_000) }).then(async (response) => response.ok && ((await response.json()) as { ready?: unknown }).ready === true).catch(() => {
    ready = null;
    return false;
  });
  return ready;
}

async function send(ask: Ask): Promise<unknown> {
  const response = await fetch("/api/ai/parse-travel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ask), signal: AbortSignal.timeout(45_000) }).catch(() => null);
  if (!response) throw new Error("No connection to the AI");
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error((body as { error?: string } | null)?.error ?? "The AI could not read this");
  return body;
}
export const askBooking = async (ask: Omit<Ask, "kind">): Promise<FoundBooking> => bookingSchema.parse(await send({ ...ask, kind: "booking" }));
export const askReceipt = async (ask: Omit<Ask, "kind">): Promise<FoundReceipt> => receiptSchema.parse(await send({ ...ask, kind: "receipt" }));

const plain = (text: string) => ` ${text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(yogya|jogja|jogjakarta|jogyakarta)\b/g, "yogyakarta").replace(/[^a-z0-9]+/g, " ").trim()} `;
const CITIES = [...AIRPORTS.values()].map(({ city, zone }) => ({ name: plain(city), zone }));
/** The time zone of the one city that a text names. Nothing when it names none, or two in different zones. */
export function zoneIn(text: string): string | undefined {
  const words = plain(text);
  const zones = new Set(CITIES.filter(({ name }) => words.includes(name)).map(({ zone }) => zone));
  return zones.size === 1 ? [...zones][0] : undefined;
}

/** Brings an answer into the shape that the app shows for review. The time zones come from the list of airports and their cities, never from the model. */
export function draftsOf(found: FoundBooking, setting: Setting): Draft[] {
  return found.events.map((event) => {
    const [a, b] = [event.from, event.to].map((stop) => (stop ? AIRPORTS.get(stop.code.toUpperCase())?.zone ?? zoneIn(stop.name) : undefined));
    const stop = (part: Stop | null): Stop | null => (part && (part.code || part.name) ? { code: part.code.toUpperCase(), name: part.name || part.code } : null);
    const zone = a ?? zoneIn(event.place) ?? setting.dest;
    return {
      kind: event.kind, title: event.title || "Without a name", date: event.date, time: event.time, zone, endDate: event.endDate ?? (event.kind === "stay" ? addDays(event.date, 1) : event.endTime ? event.date : null), endTime: event.endTime, endZone: b ?? zone,
      from: stop(event.from), to: stop(event.to), place: event.place, note: "",
      pass: { ref: event.reference, carrier: event.carrier, number: event.number, seat: event.seat, gate: event.gate, terminal: event.terminal, cabin: event.cabin, holder: event.holder },
      missing: [...(event.time || event.kind === "stay" ? [] : ["time"]), ...(event.reference ? [] : ["booking code"])],
    };
  });
}

/** Makes a photo small enough to send, on this device. Letters on a receipt stay readable at this size. */
export async function shrink(file: Blob, longest = 1_800): Promise<NonNullable<Ask["image"]>> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return { type: "image/jpeg", data: canvas.toDataURL("image/jpeg", 0.82).split(",")[1] ?? "" };
}
