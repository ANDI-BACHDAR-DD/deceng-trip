import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { App } from "@/components/app";
import { SITE } from "@/lib/site";
import "./globals.css";

const jakarta = localFont({ src: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2", variable: "--font-jakarta", weight: "200 800", display: "swap" });
const jetbrains = localFont({ src: "../fonts/jetbrains-mono-latin-wght-normal.woff2", variable: "--font-jetbrains", weight: "100 800", display: "swap" });
const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: `${SITE.name}: ${SITE.tagline.toLowerCase()}`,
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author.name, url: SITE.author.url }],
  manifest: "/manifest.json",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: SITE.short, statusBarStyle: "black-translucent" },
  // Booking codes and amounts look like phone numbers to some phones.
  formatDetection: { telephone: false },
  openGraph: { title: SITE.name, description: SITE.description, type: "website", siteName: SITE.name },
};
export const viewport: Viewport = { themeColor: "#060912", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Before the first paint, so that nobody sees the wrong mode for a moment.
const light = `try{if(localStorage.getItem("deceng-trip-light")==="day"){document.documentElement.dataset.light="day";document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#e9f0f8")}}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: light }} />
        <a href="#content" className="fixed top-2 left-2 z-[80] -translate-y-16 rounded-lg bg-ink px-4 py-2 font-bold text-canvas focus:translate-y-0">Skip to content</a>
        <App />
        {children}
      </body>
    </html>
  );
}
