"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-bold transition-[background-color,border-color,color,scale,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        sky: "bg-sky text-on hover:brightness-110",
        ink: "bg-ink text-canvas",
        outline: "border border-line-strong bg-well text-ink hover:border-faint",
        ghost: "text-muted hover:bg-well hover:text-ink",
        rose: "border border-rose/50 text-rose-ink hover:bg-rose/10",
      },
      size: { sm: "h-10 rounded-xl px-3.5 text-[14px] [&_svg]:size-[17px]", md: "h-12 rounded-2xl px-5 text-[15px] [&_svg]:size-[19px]", icon: "size-11 rounded-xl [&_svg]:size-5" },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);
export function Button({ className, variant, size, asChild = false, type, ...props }: ComponentProps<"button"> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return <Component className={cn(variants({ variant, size }), className)} {...(asChild ? {} : { type: type ?? "button" })} {...props} />;
}
