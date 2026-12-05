import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const siteUrl = process.env.SITE_URL || "https://molik-labs.github.io";
const baseInput = process.env.SITE_BASE_URL || "/ZMRIG/";
const basePath = `/${baseInput.split("/").filter(Boolean).join("/")}${baseInput === "/" ? "" : "/"}`;
const sitemap = new URL(`${basePath}sitemap-index.xml`.replace(/\/\//g, "/"), `${siteUrl.replace(/\/+$/, "")}/`);
const content = [
  "User-agent: *",
  "Allow: /",
  "",
  `Sitemap: ${sitemap.href}`,
  "",
].join("\n");

await fs.writeFile(path.join(root, "dist/robots.txt"), content);
console.log(`Wrote robots.txt for ${sitemap.href}`);
