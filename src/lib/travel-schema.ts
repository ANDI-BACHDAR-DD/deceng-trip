import { z } from "zod";
import { CURRENCIES, EVENT_KINDS } from "./types";

/** What goes to the server when somebody asks for the AI, and what comes back. Both sides check it. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
/** A model writes 7:30 or 07:30:00 now and then. That is the same time. */
const clock = z.string().overwrite((value) => value.trim().replace(/^(\d):/, "0$1:").replace(/^(\d\d:\d\d):\d\d$/, "$1")).regex(/^([01]\d|2[0-3]):[0-5]\d$/).describe("HH:MM in 24 hours");
const text = (most: number) => z.string().overwrite((value) => value.trim().slice(0, most));

export const MAX_TEXT = 20_000;
/** A picture of 3 MB, written in Base64. The hosting takes no more than 4.5 MB in one request. */
export const MAX_IMAGE = 4_200_000;
export const askSchema = z.object({
  kind: z.enum(["booking", "receipt"]),
  text: z.string().max(MAX_TEXT).optional(),
  image: z.object({ type: z.enum(["image/jpeg", "image/png", "image/webp"]), data: z.string().max(MAX_IMAGE).regex(/^[A-Za-z0-9+/]+=*$/) }).optional(),
  /** The first day of the trip, for dates without a year. */
  start: day,
}).refine((ask) => Boolean(ask.text?.trim() || ask.image), "Nothing to read");
export type Ask = z.infer<typeof askSchema>;

export const bookingSchema = z.object({
  events: z.array(z.object({
    kind: z.enum(EVENT_KINDS),
    title: text(120).describe("Short, for example 'To Zurich' or the name of the hotel"),
    date: day, time: clock.nullable(),
    endDate: day.nullable(), endTime: clock.nullable(),
    from: z.object({ code: text(5).describe("IATA or station code, empty if none is printed"), name: text(80) }).nullable(),
    to: z.object({ code: text(5), name: text(80) }).nullable(),
    place: text(200).describe("Address, or the name to search for on a map"),
    reference: text(40).describe("Booking code or PNR. Empty if none is printed"),
    carrier: text(80), number: text(20), seat: text(40), gate: text(10), terminal: text(10), cabin: text(60), holder: text(80),
  })).max(20),
});
export const receiptSchema = z.object({
  title: text(120).describe("Name of the shop or restaurant"),
  date: day.nullable(),
  currency: z.enum(CURRENCIES).nullable(),
  items: z.array(z.object({ name: text(80), total: z.number().min(0).max(1e10).describe("Price of the line, quantity included, before tax") })).max(80),
  total: z.number().min(0).max(1e10).describe("What was paid, with tax, service and discounts"),
});
export type FoundBooking = z.infer<typeof bookingSchema>;
export type FoundReceipt = z.infer<typeof receiptSchema>;
