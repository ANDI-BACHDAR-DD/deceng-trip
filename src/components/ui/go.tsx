"use client";

import type { ComponentProps, MouseEvent } from "react";
import { go } from "@/lib/route";

/** A link inside the app. Opening it in a new tab still works. */
export function Go({ href, onClick, ...props }: Omit<ComponentProps<"a">, "href"> & { href: string }) {
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(href);
  }
  return <a href={href} onClick={follow} {...props} />;
}
