import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
/** The one spring of the app. Everything that moves because of a hand uses it. */
export const SPRING = { type: "spring", stiffness: 340, damping: 28 } as const;
