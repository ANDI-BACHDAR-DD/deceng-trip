import type { TicketFile } from "@/lib/types";
import { newId, useTrips } from "@/stores/trips";
import { seal, unseal } from "./vault";

export const MOST = 20 * 1024 * 1024;
export const ACCEPT = "application/pdf,image/png,image/jpeg,image/webp";
const TYPES = ACCEPT.split(",");

/** Looks at the first bytes, because the name of a file proves nothing. */
export function typeOf(head: Uint8Array): string | null {
  const text = String.fromCharCode(...head.slice(0, 12));
  if (text.startsWith("%PDF-")) return "application/pdf";
  if (text.startsWith("\u0089PNG")) return "image/png";
  if (text.startsWith("\u00ff\u00d8\u00ff")) return "image/jpeg";
  if (text.startsWith("RIFF") && text.slice(8) === "WEBP") return "image/webp";
  return null;
}
/** Encrypts a ticket and keeps it on this device. Says what is wrong, or null. */
export async function keepFile(file: File, tripId: string, eventId: string): Promise<string | null> {
  if (file.size > MOST) return `${file.name} is larger than 20 MB`;
  const data = await file.arrayBuffer();
  const type = typeOf(new Uint8Array(data, 0, Math.min(12, data.byteLength)));
  if (!type || !TYPES.includes(type)) return `${file.name} is no PDF, PNG, JPEG or WebP`;
  const row: Omit<TicketFile, "updatedAt"> = { id: newId(), tripId, eventId, name: file.name.slice(0, 120), type, size: file.size };
  try {
    await seal(row.id, data);
  } catch {
    return "There is no room left on this device";
  }
  useTrips.getState().put("files", [row]);
  return null;
}
export async function openFile(file: TicketFile): Promise<Blob | null> {
  const data = await unseal(file.id).catch(() => null);
  return data ? new Blob([data], { type: file.type }) : null;
}
