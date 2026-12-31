import { AIRLINES, AIRPORTS } from "@/data/carriers";
import { addDays, isDay, moment } from "./time";
import { NO_PASS, type Clock, type Day, type EventKind, type Pass, type Stop, type TripEvent } from "./types";

/** What was found in a mail. It goes to a person for a look before it becomes a part of the trip. */
export type Draft = Omit<TripEvent, "id" | "tripId" | "updatedAt"> & { /** What the text did not say. */ missing: string[] };
/** Where the trip is, for all that a mail leaves out. */
export type Setting = { start: Day; home: string; dest: string };

const MONTHS = ["jan", "feb", "mar|mär", "apr", "may|mei|mai", "jun", "jul", "aug|agu|agt", "sep", "oct|okt", "nov", "dec|des|dez"];
const MONTH = "(jan(?:uary|uari|uar)?|feb(?:ruary|ruari|ruar)?|mar(?:ch|et)?|märz?|apr(?:il)?|may|mei|mai|june?|juni|july?|juli|aug(?:ust)?|agu(?:stus)?|agt|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[csz](?:ember)?)(?![a-zä])\\.?";
const DATES = new RegExp(
  [`(\\d{4})-(\\d{2})-(\\d{2})`, `\\b(\\d{1,2})(?:st|nd|rd|th|\\.)?[\\s-]+${MONTH}[\\s,-]*(\\d{4}|'\\d{2}|\\d{2}(?![\\d:.]))?`, `\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:,?\\s+(\\d{4}))?`, `\\b(\\d{1,2})[/.](\\d{1,2})[/.](\\d{4}|\\d{2})\\b`].join("|"),
  "gi",
);
type Found<T> = { value: T; at: number; end: number };

const pad = (value: number | string) => String(value).padStart(2, "0");
const monthOf = (name: string) => MONTHS.findIndex((names) => new RegExp(`^(?:${names})`, "i").test(name)) + 1;

/** Reads dates in English, Indonesian and German. A date without a year is the next one after the trip was planned. */
export function findDates(text: string, setting: Setting): Found<Day>[] {
  const year = (day: number, month: number, written: string | undefined) => {
    if (written) return written.length === 4 ? written : `20${written.replace("'", "")}`;
    // A little before the start is still this trip: the train to the airport.
    const own = Number(setting.start.slice(0, 4));
    const guess = [own - 1, own, own + 1].map((y) => `${y}-${pad(month)}-${pad(day)}`).filter(isDay);
    return (guess.find((candidate) => candidate >= addDays(setting.start, -30)) ?? `${own}`).slice(0, 4);
  };
  const found: Found<Day>[] = [];
  for (const match of text.matchAll(DATES)) {
    const [whole, y1, m1, d1, d2, m2, y2, m3, d3, y3, d4, m4, y4] = match;
    let day = "";
    if (y1) day = `${y1}-${m1}-${d1}`;
    else if (d2) day = `${year(Number(d2), monthOf(m2!), y2)}-${pad(monthOf(m2!))}-${pad(d2)}`;
    else if (m3) day = `${year(Number(d3), monthOf(m3), y3)}-${pad(monthOf(m3))}-${pad(d3!)}`;
    else if (d4) day = `${year(Number(d4), Number(m4), y4)}-${pad(m4!)}-${pad(d4)}`;
    if (isDay(day)) found.push({ value: day, at: match.index, end: match.index + whole.length });
  }
  return found;
}

/** Reads 18:40, 18.40 WIB, 6:40 PM. A point only counts next to a zone, a word for time or a dash, because prices have points too. */
export function findTimes(text: string): Found<Clock>[] {
  const found: Found<Clock>[] = [];
  const pattern = /(?<![\d.:,])([01]?\d|2[0-3])([:.])([0-5]\d)(?![\d.,]*\d)(?::[0-5]\d)?\s*(am\b|pm\b|a\.m\.|p\.m\.)?(\s*(?:WIB|WITA|WIT|CET|CEST|Uhr|hrs?|h)\b)?/gi;
  for (const match of text.matchAll(pattern)) {
    const [whole, hour, mark, minute, half, zone] = match;
    if (mark === "." && !zone && !half && !/(pukul|jam|at|um|dep|arr|berangkat|tiba|time|waktu)\W*$/i.test(text.slice(Math.max(0, match.index - 14), match.index)) && !/^\s*[-–—→]\s*\d{1,2}\.\d{2}/.test(text.slice(match.index + whole.length)) && !/\d{1,2}\.\d{2}\s*[-–—→]\s*$/.test(text.slice(Math.max(0, match.index - 10), match.index))) continue;
    let h = Number(hour);
    if (half) h = (h % 12) + (/^p/i.test(half) ? 12 : 0);
    if (h < 24) found.push({ value: `${pad(h)}:${minute}`, at: match.index, end: match.index + whole.trimEnd().length });
  }
  return found;
}

const REF = /(?:booking\s*(?:code|ref(?:erence)?|number|no\.?|id)|pnr(?:\s*code)?|kode\s*(?:booking|pemesanan|reservasi)|(?:no(?:mor|\.)?|id)\s*(?:pesanan|konfirmasi|reservasi|booking)|confirmation\s*(?:code|number|no\.?)?|reservation\s*(?:code|number|no\.?)|record\s*locator|itinerary\s*(?:number|no\.?|id)|buchungs(?:nummer|code|referenz)|reservierungs(?:nummer|code))\s*(?:\([^)\n]{0,24}\))?\s*(?:is|adalah|ist)?\s*[:#]?\s*\n?\s*#?([A-Z0-9][A-Z0-9.\-]{3,18}[A-Z0-9])/gi;
/** The code of the booking. Words like "number" or "details" after a heading are none. */
export function findRef(text: string): string {
  for (const [, code] of text.matchAll(REF)) if (code && (/\d/.test(code) || (/^[A-Z]{5,8}$/.test(code) && !/^(HOTEL|TICKET|DETAIL|DETAILS|FLIGHT|NUMBER|STATUS|BOOKING|CONFIRM|PASSENG)/.test(code)))) return code;
  return "";
}
const grab = (text: string, pattern: RegExp): string => pattern.exec(text)?.[1]?.trim().replace(/\s{2,}/g, " ") ?? "";
const detail = (text: string): Partial<Pass> => ({
  seat: grab(text, /(?:seat(?:\s*(?:no\.?|number))?|kursi|(?:tempat|nomor)\s*duduk|sitz(?:platz)?)\s*[:#]?\s*((?:[A-Z]{2,4}[ -]?\d{1,2}\s*[/,]\s*)?(?:\d{1,3}\s?[A-K]|[A-K]\d{1,2})(?:\s*,\s*\d{1,3}\s?[A-K])*)\b/i).toUpperCase(),
  gate: grab(text, /(?:gate|gerbang|pintu)\s*[:#]?\s*([A-Z]?\d{1,3}[A-Z]?)\b/i),
  terminal: grab(text, /terminal\s*[:#]?\s*([A-Z]?\d[A-Z]?|[A-Z])\b/i),
  cabin: grab(text, /\b(economy|ekonomi|business|bisnis|eksekutif|executive|first|premium economy|luxury)\b(?:\s*class)?/i),
  holder: grab(text, /(?:passenger(?:\s*name)?|nama\s*(?:penumpang|tamu)|penumpang|\bguest(?:\s*name)?|traveller|reisende[r]?)\s*(?::|\n)\s*(?:(?:mr|mrs|ms|mstr|tn|ny|nn)\.?\s+)?([A-Z][A-Za-z'.]+(?:[ /][A-Z][A-Za-z'.]+){0,4})/i),
});
const pass = (part: Partial<Pass>): Pass => ({ ...NO_PASS, ...part });

/** Moves the arrival to the next day when the clocks say that it would otherwise be before the departure. */
function arrival(date: Day, time: Clock | null, zone: string, endTime: Clock | null, endZone: string, plus: number, own: Day | undefined): Day | null {
  if (!endTime) return null;
  if (own && own >= date) return own;
  let day = addDays(date, plus);
  if (time) while (moment(day, endTime, endZone) <= moment(date, time, zone)) day = addDays(day, 1);
  return day;
}
const missing = (event: Omit<Draft, "missing">, dated: boolean): Draft => ({
  ...event,
  missing: [...(dated ? [] : ["date"]), ...(event.time ? [] : ["time"]), ...(event.kind !== "stay" && (!event.from || !event.to) ? ["route"] : []), ...(event.pass.ref ? [] : ["booking code"])],
});

type Hit = { at: number; end: number; carrier: string; number: string };
function flights(text: string, setting: Setting, ref: string): Draft[] {
  const hits: Hit[] = [];
  for (const match of text.matchAll(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])[\s-]?(\d{2,4})\b(?![:.\d])/g)) {
    const [whole, code, number] = match;
    if (!AIRLINES[code!] || hits.some((hit) => hit.number === `${code} ${number}`)) continue;
    // "8B 12" on a line about seats is a seat, and "ID 1234" is often a number of something else.
    if (/(seat|kursi|gate|row|order|booking|invoice|tax|vat|customer|member|user)\W*(id|no|number)?\W*$/i.test(text.slice(Math.max(0, match.index - 16), match.index))) continue;
    hits.push({ at: match.index, end: match.index + whole.length, carrier: AIRLINES[code!]!, number: `${code} ${number}` });
  }
  const dates = findDates(text, setting);
  const whole = detail(text);
  /** The date right above a flight number, in the same paragraph. */
  const head = (i: number) => dates.filter((date) => date.at >= (hits[i - 1]?.end ?? 0) && date.end <= hits[i]!.at && hits[i]!.at - date.end < 160 && !text.slice(date.end, hits[i]!.at).includes("\n\n")).at(-1);
  // The first flight shows how this mail is built, and the others follow it.
  const line = hits[0] ? text.slice(hits[0].end, text.indexOf("\n", hits[0].end) + 1 || undefined) : "";
  const above = Boolean(hits.length && head(0) && !findDates(line, setting).length);
  return hits.flatMap((hit, i): Draft[] => {
    const limit = (above && hits[i + 1] ? head(i + 1)?.at : undefined) ?? hits[i + 1]?.at ?? text.length;
    const before = hits[i - 1]?.end ?? 0;
    // Most mails name the flight first. Some print the route and the date above it.
    const codes = (from: number, to: number) => [...text.slice(from, to).matchAll(/\b([A-Z]{3})\b/g)].filter(([, code]) => AIRPORTS.has(code!)).map((match) => ({ code: match[1]!, at: from + match.index, end: from + match.index + 3 }));
    const distinct = (list: { code: string; at: number; end: number }[]) => list.filter((one, j) => list.findIndex((other) => other.code === one.code) === j);
    let from = hit.end;
    let to = limit;
    let route = distinct(codes(from, to)).slice(0, 2);
    if (route.length < 2) {
      const over = distinct(codes(before, hit.at)).slice(-2);
      if (over.length === 2) {
        route = over;
        from = Math.max(before, text.lastIndexOf("\n\n", over[0]!.at) + 1);
        to = limit;
      }
    }
    const [a, b] = route.map(({ code }) => AIRPORTS.get(code)!);
    const block = text.slice(from, to);
    const times = findTimes(block).filter((time) => !/boarding|check-?in|gate clos|counter|naik/i.test(block.slice(Math.max(0, time.at - 26), time.at).split("\n").at(-1) ?? ""));
    const inside = dates.filter((date) => date.at >= from && date.at < to);
    const nearest = dates.filter((date) => date.at < hit.at).at(-1);
    const first = (above ? head(i) : undefined) ?? inside[0] ?? nearest;
    const date = first?.value ?? setting.start;
    const [time, endTime] = [times[0]?.value ?? null, times[1]?.value ?? null];
    const zone = a?.zone ?? setting.home;
    const endZone = b?.zone ?? (a ? setting.dest : zone);
    const plus = Number(times[1] ? /^\s*\(?\+(\d)/.exec(block.slice(times[1].end))?.[1] ?? 0 : 0);
    const second = inside.find((other) => first && other.at > first.at && other.value > date && other.value <= addDays(date, 2));
    if (!a && !time && !first) return [];
    const stop = (spot: typeof a): Stop | null => (spot ? { code: spot.code, name: spot.city } : null);
    const own = detail(block);
    return [
      missing(
        {
          kind: "flight", title: b ? `To ${b.city}` : `Flight ${hit.number}`, date, time, zone, endDate: arrival(date, time, zone, endTime, endZone, plus, plus ? undefined : second?.value), endTime, endZone,
          from: stop(a), to: stop(b), place: a ? `${a.city} airport ${a.code}` : "", note: "",
          // Seats differ from flight to flight. Only a mail with a single flight lends it whatever stands elsewhere.
          pass: pass({ ref, carrier: hit.carrier, number: hit.number, seat: own.seat || (hits.length === 1 ? whole.seat : ""), gate: own.gate ?? "", terminal: own.terminal ?? "", cabin: own.cabin || whole.cabin || "", holder: whole.holder ?? "" }),
        },
        Boolean(first),
      ),
    ];
  });
}

const TRAIN = /kereta|\bKAI\b|stasiun|gerbong|\btrain\b|\bSBB\b|\bCFF\b|bahnhof|\bHB\b|\bICE\b|railway|shinkansen|whoosh/i;
function trains(text: string, setting: Setting, ref: string): Draft[] {
  const name = "([A-ZÄÖÜ][\\p{L}'. ]{1,34}?)";
  const route = new RegExp(`${name}\\s*\\(([A-Z]{2,4})\\)\\s*(?:-|–|—|→|>|ke|to|nach)\\s*${name}\\s*\\(([A-Z]{2,4})\\)`, "u").exec(text) ?? new RegExp(`(?:from|dari|von)\\s*:?\\s*${name}()\\s*(?:\\n|\\s)(?:to|ke|nach)\\s*:?\\s*${name}()(?=[\\n,;(]|\\s+(?:on|pada|am|at)\\b|$)`, "iu").exec(text);
  const times = findTimes(text);
  const [first] = findDates(text, setting);
  if (!route && !times.length) return [];
  const [, a, aCode, b, bCode] = route ?? [];
  const indonesian = /kereta|KAI|stasiun|gerbong|penumpang|whoosh/i.test(text);
  const zone = indonesian ? "Asia/Jakarta" : setting.dest;
  const number = grab(text, /(?:nama\s*(?:kereta|ka)|kereta|train(?:\s*(?:name|no\.?|number))?)\s*:\s*([A-Z][\w ]{2,24}?(?:\s*\(?\d{1,4}\)?)?)(?=\n|,|;|$)/i) || grab(text, /\bKA\s+([A-Z][\w ]{2,24}?(?:\s*\(?\d{1,4}\)?)?)(?=\n|,|;|$)/) || grab(text, /\b((?:ICE?|IR|EC|RE|S)\s?\d{1,4})\b/);
  const date = first?.value ?? setting.start;
  const [time, endTime] = [times[0]?.value ?? null, times[1]?.value ?? null];
  const own = detail(text);
  return [
    missing(
      {
        kind: "train", title: b ? `To ${b.trim()}` : "Train", date, time, zone, endDate: arrival(date, time, zone, endTime, zone, 0, undefined), endTime, endZone: zone,
        from: a ? { code: aCode ?? "", name: a.trim() } : null, to: b ? { code: bCode ?? "", name: b.trim() } : null, place: a ? `${indonesian ? "Stasiun " : ""}${a.trim()}${indonesian ? "" : " station"}` : "", note: "",
        pass: pass({ ...own, ref, carrier: indonesian ? "Kereta Api Indonesia" : /SBB|CFF/.test(text) ? "SBB" : "", number, seat: own.seat || grab(text, /(?:kursi|seat|coach|gerbong)[^\n:]*[:#]?\s*([A-Z]{2,4}[ -]?\d{1,2}\s*[/,-]\s*\d{1,2}[A-E])/i) }),
      },
      Boolean(first),
    ),
  ];
}

function stays(text: string, setting: Setting, ref: string): Draft[] {
  const after = (pattern: RegExp) => {
    const match = pattern.exec(text);
    if (!match) return null;
    const rest = text.slice(match.index + match[0].length, match.index + match[0].length + 90);
    // The date of the check-out must not become the date of the check-in.
    const cut = rest.search(/check-?\s?(?:in|out)|abreise|departure/i);
    const own = cut > 0 ? rest.slice(0, cut) : rest;
    return { date: findDates(own, setting)[0]?.value, time: findTimes(own)[0]?.value };
  };
  const arrive = after(/check-?\s?in(?:\s*(?:date|time))?|anreise|arrival|tanggal\s*masuk/i);
  const leave = after(/check-?\s?out(?:\s*(?:date|time))?|abreise|departure|tanggal\s*keluar/i);
  if (!arrive?.date && !leave?.date) return [];
  const named = grab(text, /(?:hotel|property|accommodation|akomodasi|penginapan|unterkunft)(?:\s*name)?\s*:\s*([^\n]{3,60})/i) || grab(text, /(?:booking|reservation|stay|pesanan|reservasi)\s+(?:at|in|di|for)\s+(?:the\s+)?([A-Z][^\n,.!]{2,56}?)(?=\s+(?:is|has|telah|sudah|from)\b|[\n,.!]|$)/i) || grab(text, /^\s*((?:Hotel|Hostel|Guest ?house|Homestay|Villa|Ibis|Novotel)\b[^\n,]{0,48})/im);
  const nights = Number(grab(text, /(\d{1,2})\s*(?:nights?|malam|nächte?)/i)) || 1;
  const date = arrive?.date ?? addDays(leave!.date!, -nights);
  const time = arrive?.time ?? null;
  const own = detail(text);
  return [
    {
      kind: "stay", title: named || "Hotel", date, time, zone: setting.dest, endDate: leave?.date ?? addDays(date, nights), endTime: leave?.time ?? null, endZone: setting.dest, from: null, to: null,
      place: grab(text, /(?:address|alamat|adresse)\s*[:#]?\s*\n?\s*([^\n]{6,110})/i) || named, note: "",
      pass: pass({ ref, holder: own.holder ?? "", cabin: grab(text, /(?:room(?:\s*type)?|kamar|tipe\s*kamar|zimmer)\s*:\s*([^\n]{3,50})/i) }),
      missing: [...(arrive?.date ? [] : ["date"]), ...(named ? [] : ["name"]), ...(ref ? [] : ["booking code"])],
    },
  ];
}

/** Reads the text of a confirmation on this device, without a connection and without sending it anywhere. */
export function readBooking(raw: string, setting: Setting): Draft[] {
  const text = raw.replace(/\r\n?/g, "\n").replace(/[\u00a0\u2007\u202f\t]/g, " ").replace(/[ ]{2,}/g, " ").slice(0, 40_000);
  const ref = findRef(text);
  const found = flights(text, setting, ref);
  if (!found.length && TRAIN.test(text)) found.push(...trains(text, setting, ref));
  found.push(...stays(text, setting, ref).filter((stay) => !found.length || (/hotel|hostel|homestay|guest ?house|villa|kamar|room/i.test(text) && !stay.missing.includes("name"))));
  return found.sort((a, b) => moment(a.date, a.time ?? "12:00", a.zone) - moment(b.date, b.time ?? "12:00", b.zone));
}
export const KIND_NAMES: Record<EventKind, string> = { flight: "Flight", train: "Train", bus: "Bus", ferry: "Ferry", car: "Car", stay: "Stay", activity: "Activity", food: "Food" };
