import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "src/content/docs");
const sources = [
  {
    locale: "root",
    from: path.join(root, "docs"),
    to: path.join(output, "docs"),
  },
  {
    locale: "vi",
    from: path.join(root, "i18n/vi/docusaurus-plugin-content-docs/current"),
    to: path.join(output, "vi/docs"),
  },
];

const baseRaw = process.env.SITE_BASE_URL || "/ZMRIG/";
const basePath = baseRaw === "/" ? "/" : `/${baseRaw.split("/").filter(Boolean).join("/")}/`;
const componentNames = new Set([
  "CoinMatrix",
  "InstallBuilder",
  "PoolTable",
  "ProfitCalculator",
]);

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(file)));
    else if (/\.mdx?$/.test(entry.name)) files.push(file);
  }
  return files;
}

function transform(content, sourceFile, targetFile, locale) {
  let result = content.replace(/^(---\r?\n)[\s\S]*?^---\r?\n/m, (frontmatter) =>
    frontmatter.replace(/^slug:\s*.*\r?\n/gm, ""),
  );

  const componentsDir = path.join(root, "src/components");
  const relativeComponents = path
    .relative(path.dirname(targetFile), componentsDir)
    .split(path.sep)
    .join("/");
  const importPrefix = relativeComponents.startsWith(".")
    ? relativeComponents
    : `./${relativeComponents}`;

  result = result.replace(
    /import\s+(CoinMatrix|InstallBuilder|PoolTable|ProfitCalculator)\s+from\s+['"]@site\/src\/components\/([^'"]+)['"];?/g,
    (_match, name, file) => {
      const extension = path.extname(file) || ".jsx";
      const stem = file.replace(/\.(jsx|js|tsx|ts)$/, "");
      return `import ${name} from '${importPrefix}/${stem}${extension}';`;
    },
  );

  const localizedLinks = locale === "vi" ? `${basePath}vi/` : basePath;
  result = result.replace(
    /\]\((\/docs\/[^)#\s]+)(#[^)]*)?\)/g,
    (_match, target, fragment = "") => `](${localizedLinks}${target.slice(1)}/${fragment})`,
  );

  for (const name of componentNames) {
    const tag = new RegExp(`<${name}(\\s[^>]*)?\\s*\\/>`, "g");
    result = result.replace(tag, (_match, props = "") => {
      const localeProp = ` locale="${locale === "vi" ? "vi" : "en"}"`;
      const baseProp = " baseUrl={import.meta.env.BASE_URL}";
      return `<${name}${props}${localeProp}${baseProp} client:load />`;
    });
  }

  if (result.includes("@site/src/components/")) {
    throw new Error(`Unconverted component import in ${sourceFile}`);
  }
  return result;
}

for (const source of sources) {
  await fs.rm(source.to, { recursive: true, force: true });
  await fs.mkdir(source.to, { recursive: true });
  for (const input of await walk(source.from)) {
    const relative = path.relative(source.from, input);
    const target = path.join(source.to, relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    const original = await fs.readFile(input, "utf8");
    const converted = transform(original, input, target, source.locale);
    await fs.writeFile(target, converted);
  }
}

console.log("Synced English and Vietnamese docs into the Starlight content collection.");
