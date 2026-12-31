"use client";

import { Copy as Icon } from "lucide-react";
import { useUi } from "@/stores/ui";
import { Button } from "./button";

export async function copyText(text: string, name: string): Promise<void> {
  const { say } = useUi.getState();
  try {
    await navigator.clipboard.writeText(text);
    say(`${name} copied`);
  } catch {
    say("The browser did not allow copying");
  }
}
export function CopyButton({ text, name, className }: { text: string; name: string; className?: string }) {
  return <Button size="icon" variant="ghost" aria-label={`Copy the ${name.toLowerCase()}`} onClick={() => void copyText(text, name)} className={className}><Icon /></Button>;
}
