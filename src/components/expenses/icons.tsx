import { BedDouble, TramFront, CircleEllipsis, ShoppingBag, Ticket, Utensils, type LucideIcon } from "lucide-react";
import type { Category } from "@/lib/types";

export const CATEGORY: Record<Category, { name: string; Icon: LucideIcon }> = { stay: { name: "Stay", Icon: BedDouble }, transport: { name: "Transport", Icon: TramFront }, food: { name: "Food", Icon: Utensils }, tickets: { name: "Tickets", Icon: Ticket }, gear: { name: "Gear", Icon: ShoppingBag }, other: { name: "Other", Icon: CircleEllipsis } };
/** One letter for a person. Two when somebody else starts with the same. */
export const initials = (name: string, all: readonly string[]): string => (all.filter((other) => other[0]?.toUpperCase() === name[0]?.toUpperCase()).length > 1 ? name.slice(0, 2) : name.slice(0, 1));
