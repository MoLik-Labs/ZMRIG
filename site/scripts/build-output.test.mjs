import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const baseInput = process.env.SITE_BASE_URL || "/ZMRIG/";
const cleanBase = `/${baseInput.split("/").filter(Boolean).join("/")}`;
const basePath = cleanBase === "/" ? "/" : `${cleanBase}/`;
const siteUrl = process.env.SITE_URL || "https://molik-labs.github.io";

async function filesUnder(directory) {
  const found = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...(await filesUnder(fullPath)));
    else found.push(fullPath);
  }
  return found;
}

function docSources(locale) {
  return path.join(
    root,
    locale === "vi" ? "i18n/vi/docusaurus-plugin-content-docs/current" : "docs",
  );
}

function routeFromSource(source, locale) {
  const relative = path.relative(docSources(locale), source);
  const segments = relative.split(path.sep);
  segments[segments.length - 1] = segments.at(-1).replace(/\.mdx?$/i, "");
  if (segments.at(-1).toLowerCase() === "index") segments.pop();
  return segments.join("/");
}

function pageFile(route) {
  const normalized = route.replace(/^\/+|\/+$/g, "");
  return path.join(dist, normalized, "index.html");
}

test("the bilingual Starlight build contains every source document and homepage", async () => {
  for (const [locale, prefix] of [["en", ""], ["vi", "vi/"]]) {
    const sources = (await filesUnder(docSources(locale))).filter((file) => /\.mdx?$/i.test(file));
    assert.ok(sources.length > 0, `no ${locale} documentation sources found`);
    for (const source of sources) {
      const route = routeFromSource(source, locale);
      const output = pageFile(`${prefix}docs/${route}`);
      await fs.access(output).catch(() => assert.fail(`missing built page for ${source}: ${output}`));
    }
    const homepage = pageFile(prefix || "");
    const html = await fs.readFile(homepage, "utf8");
    assert.match(html, locale === "vi" ? /<html lang="vi"/ : /<html lang="en"/);
    assert.match(html, /data-zm-theme-select/);
    assert.match(html, /zm-home__hero/);
  }
});

test("interactive documentation tools are server-rendered and hydrated", async () => {
  const builder = await fs.readFile(pageFile("docs/install/builder"), "utf8");
  const calculator = await fs.readFile(pageFile("docs/economics/profitability"), "utf8");
  const poolTable = await fs.readFile(pageFile("docs/pools/choosing"), "utf8");
  assert.match(builder, /astro-island/);
  assert.match(builder, /zm-builder/);
  assert.match(builder, /zm-wallet-hint/);
  assert.match(calculator, /astro-island/);
  assert.match(calculator, /Profitability calculator|profitability/i);
  assert.match(poolTable, /astro-island/);
  assert.match(poolTable, /zm-table/);
});

test("all local links in generated pages resolve inside the static GitHub Pages artifact", async () => {
  const htmlFiles = (await filesUnder(dist)).filter((file) => file.endsWith(".html") && path.basename(file) !== "404.html");
  assert.ok(htmlFiles.length >= 60, `expected both language builds, found ${htmlFiles.length} HTML files`);
  const missing = new Set();
  const errors = [];
  for (const htmlFile of htmlFiles) {
    const html = await fs.readFile(htmlFile, "utf8");
    for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      const value = match[1].replaceAll("&amp;", "&");
      if (!value || value.startsWith("#") || /^(?:data:|mailto:|tel:|javascript:)/i.test(value)) continue;
      let url;
      try {
        url = new URL(value, siteUrl);
      } catch {
        errors.push(`${path.relative(dist, htmlFile)}: invalid URL ${value}`);
        continue;
      }
      if (url.origin !== new URL(siteUrl).origin && url.origin !== "https://molik-labs.github.io") continue;
      if (!url.pathname.startsWith(basePath)) continue;
      const relative = decodeURIComponent(url.pathname.slice(basePath.length));
      const target = path.resolve(dist, relative || "index.html");
      if (!target.startsWith(`${dist}${path.sep}`) && target !== path.join(dist, "index.html")) {
        errors.push(`${path.relative(dist, htmlFile)}: URL escapes build output: ${value}`);
        continue;
      }
      let candidate = target;
      try {
        const stat = await fs.stat(candidate);
        if (stat.isDirectory()) candidate = path.join(candidate, "index.html");
      } catch {
        if (!path.extname(candidate)) candidate = path.join(candidate, "index.html");
      }
      try {
        await fs.access(candidate);
      } catch {
        missing.add(`${path.relative(dist, htmlFile)} → ${value} (${path.relative(dist, candidate)})`);
      }
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual([...missing], []);
});

test("Pagefind, no-Jekyll marker, and deployment-aware sitemap are present", async () => {
  await fs.access(path.join(dist, ".nojekyll"));
  await fs.access(path.join(dist, "pagefind/pagefind.js"));
  const robots = await fs.readFile(path.join(dist, "robots.txt"), "utf8");
  assert.ok(robots.includes(new URL(`${basePath}sitemap-index.xml`, `${siteUrl.replace(/\/+$/, "")}/`).href), "robots.txt does not point at this build’s sitemap index");
  await fs.access(path.join(dist, "pagefind/pagefind.en_7f94d1e679.pf_meta")).catch(async () => {
    const files = await fs.readdir(path.join(dist, "pagefind"));
    assert.ok(files.some((file) => file.endsWith(".pf_meta")), "Pagefind language indexes are missing");
  });
});
