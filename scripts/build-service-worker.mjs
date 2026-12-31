// Runs after `next build`: lists everything the app needs without a connection and writes public/sw.js.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
/** @param {string} folder @returns {string[]} */
const walk = (folder) =>
  readdirSync(new URL(folder, root), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(`${folder}${entry.name}/`) : [`${folder}${entry.name}`]));

const files = [
  ...walk(".next/static/").filter((file) => !file.endsWith(".map")).map((file) => `/_next/${file.slice(".next/".length)}`),
  ...walk("public/").filter((file) => file !== "public/sw.js" && file !== "public/og.png").map((file) => file.slice("public".length)),
].map((file) => encodeURI(file)).sort();

const template = readFileSync(new URL("scripts/service-worker.js", root), "utf8");
const build = readFileSync(new URL(".next/BUILD_ID", root), "utf8");
const version = createHash("sha256").update(template).update(build).update(JSON.stringify(files)).digest("hex").slice(0, 12);
writeFileSync(
  new URL("public/sw.js", root),
  template.replace("__VERSION__", version).replace("/*__FILES__*/ []", JSON.stringify(files)),
);
console.log(`Service worker ${version}: ${files.length} files work offline`);
