// Draws every size of the app icon from one mark. Run it after a change to the logo: npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const mark = `<path d="M3 8a3 3 0 0 1 3-3h14v4.2a1.8 1.8 0 0 0 0 3.6v6.4a1.8 1.8 0 0 0 0 3.6V27H6a3 3 0 0 1-3-3Z" fill="#0EA5E9"/><path d="M22.4 5H26a3 3 0 0 1 3 3v16a3 3 0 0 1-3 3h-3.6v-4.2a1.8 1.8 0 0 0 0-3.6v-6.4a1.8 1.8 0 0 0 0-3.6Z" fill="#F2F6FC"/><path d="m7 18.6 10-8.2-3.7 11.4-1.9-4Z" fill="#04121D"/>`;
/** @param {number} radius @param {number} scale share of the icon that the mark takes */
const icon = (radius, scale) => {
  const size = 32 * scale;
  const x = (32 - size) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="${radius}" fill="#060912"/><g transform="translate(${x} ${(32 - size) / 2}) scale(${scale})">${mark}</g></svg>`;
};
const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("icon.svg", out), icon(7.5, 0.74));
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toFile(new URL(name, out).pathname);
await png(icon(7.5, 0.74), 192, "icon-192.png");
await png(icon(7.5, 0.74), 512, "icon-512.png");
// Android and iOS cut these to their own shape, so they fill the square and keep the mark clear of the edge.
await png(icon(0, 0.58), 512, "maskable-512.png");
await png(icon(0, 0.66), 180, "apple-touch-icon.png");
