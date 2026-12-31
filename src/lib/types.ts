/** Everything the app knows. Each record carries its own id and the time of its last change, so that two devices can be brought together. */
export const CURRENCIES = ["IDR", "CHF", "EUR", "USD", "SGD", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** A calendar day, 2027-05-07. It has no time zone: a trip starts on the seventh wherever the reader is. */
export type Day = string;
/** A wall clock, 09:15. */
export type Clock = string;

export type Spot = { code: string; city: string; country: string; zone: string };
export type Member = { id: string; name: string };
export type TripKind = "study" | "race" | "leisure";
export type Bag = "cabin" | "checked" | "vest" | "worn";
export type WeighedBag = Exclude<Bag, "worn">;

type Kept = { id: string; updatedAt: number };
type OfTrip = Kept & { tripId: string };

export type Trip = Kept & {
  name: string;
  kind: TripKind;
  home: Spot;
  dest: Spot;
  start: Day;
  end: Day;
  base: Currency;
  /** In the smallest unit of the base currency. Null when nobody set one. */
  budget: number | null;
  members: Member[];
  /** Grams that each bag may weigh. */
  limits: Record<WeighedBag, number>;
  sample: boolean;
  archived: boolean;
};

export const EVENT_KINDS = ["flight", "train", "bus", "ferry", "car", "stay", "activity", "food"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export type Stop = { code: string; name: string };
/** What stands on a ticket. Empty where the ticket says nothing. */
export type Pass = { ref: string; carrier: string; number: string; seat: string; gate: string; terminal: string; cabin: string; holder: string };
export type TripEvent = OfTrip & {
  kind: EventKind;
  title: string;
  date: Day;
  time: Clock | null;
  zone: string;
  endDate: Day | null;
  endTime: Clock | null;
  endZone: string;
  from: Stop | null;
  to: Stop | null;
  /** What to look for on a map. */
  place: string;
  note: string;
  pass: Pass;
};

export type PackItem = OfTrip & {
  name: string;
  category: string;
  bag: Bag;
  /** For one piece. Null when nobody has weighed it. */
  grams: number | null;
  quantity: number;
  packed: boolean;
  /** Required by a race or an authority. */
  must: boolean;
  order: number;
};

export type BillItem = { id: string; name: string; amount: number; /** Nobody means everybody. */ who: string[] };
export type Split =
  | { mode: "equal"; among: string[] }
  | { mode: "custom"; amounts: Record<string, number> }
  /** What the items don't add up to is tax, service or a discount, and follows the items. */
  | { mode: "items"; items: BillItem[] };
export const CATEGORIES = ["stay", "transport", "food", "tickets", "gear", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Expense = OfTrip & {
  /** A payment is money that a member handed to another one to settle up. It is no cost of the trip. */
  kind: "expense" | "payment";
  title: string;
  category: Category;
  date: Day;
  amount: number;
  currency: Currency;
  /** How much one unit of the currency was worth in the base currency of the trip on that day. */
  rate: number;
  paidBy: string;
  split: Split;
};

export const PHASES = [30, 14, 7, 1] as const;
export type Phase = (typeof PHASES)[number];
export type Milestone = OfTrip & { days: Phase; title: string; detail: string; done: boolean; order: number };

export type TicketFile = OfTrip & { eventId: string; name: string; type: string; size: number };

export type Everything = { trips: Trip[]; events: TripEvent[]; items: PackItem[]; expenses: Expense[]; milestones: Milestone[]; files: TicketFile[] };
export type Table = keyof Everything;
export type Row<T extends Table> = Everything[T][number];

export const NO_PASS: Pass = { ref: "", carrier: "", number: "", seat: "", gate: "", terminal: "", cabin: "", holder: "" };
