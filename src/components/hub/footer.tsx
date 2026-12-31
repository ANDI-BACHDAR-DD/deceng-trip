"use client";

import { SITE } from "@/lib/site";
import { Install } from "./install";
import { Keep } from "./keep";

const SUITE = [["Kompas", "https://deceng-kompas.vercel.app"], ["PDF", "https://deceng-pdf.vercel.app"], ["Media", "https://deceng-media.vercel.app"], ["Link & QR", "https://deceng-link-qr.vercel.app"]] as const;
const link = "underline decoration-line-strong underline-offset-4 hover:text-ink";

export function Footer() {
  return (
    <footer className="mt-16 space-y-6">
      <Keep />
      <Install />
      <p className="max-w-[78ch] text-[14px] leading-relaxed text-muted">Everything you enter is stored on this device, and no account is needed. Also from the same workshop: {SUITE.map(([name, url], i) => <span key={url}>{i ? (i === SUITE.length - 1 ? " and " : ", ") : ""}<a className={link} href={url}>Deceng {name}</a></span>)}. Made by <a className={link} href={SITE.author.url}>{SITE.author.name}</a>.</p>
    </footer>
  );
}
