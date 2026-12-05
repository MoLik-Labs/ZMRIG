import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import PRESETS from "./src/theme/theme-presets.json" with { type: "json" };

const SITE = process.env.SITE_URL || "https://molik-labs.github.io";
const baseInput = process.env.SITE_BASE_URL || "/ZMRIG/";
const basePath = baseInput.split("/").filter(Boolean).join("/");
const BASE = basePath ? `/${basePath}/` : "/";
const REPO = "https://github.com/MoLik-Labs/ZMRIG";
const themeChoices = PRESETS.themes.map(({ id, mode, palette }) => ({ id, mode, palette }));
const themeBootstrap = `(()=>{const choices=${JSON.stringify(themeChoices)};const fallback=${JSON.stringify(PRESETS.default)};const key=${JSON.stringify(PRESETS.storageKey)};const root=document.documentElement;let id=fallback;try{const stored=localStorage.getItem(key);if(choices.some((choice)=>choice.id===stored))id=stored}catch{}const choice=choices.find((item)=>item.id===id)||choices[0];if(choice.palette)root.setAttribute("data-palette",choice.palette);else root.removeAttribute("data-palette");const mode=choice.mode==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):choice.mode;root.setAttribute("data-theme-choice",choice.mode);root.setAttribute("data-theme",mode);try{localStorage.setItem("starlight-theme",choice.mode==="system"?"":choice.mode)}catch{}})();`;

const sidebar = [
  { slug: "docs/intro" },
  {
    label: "Install",
    translations: { vi: "Cài đặt" },
    collapsed: false,
    items: [{ autogenerate: { directory: "docs/install" } }],
  },
  {
    label: "Operate",
    translations: { vi: "Vận hành" },
    collapsed: false,
    items: [
      { autogenerate: { directory: "docs/operate" } },
      { slug: "docs/configure/config-file" },
      { slug: "docs/configure/cli" },
    ],
  },
  {
    label: "Fleet",
    translations: { vi: "Fleet và appliance" },
    items: [
      { autogenerate: { directory: "docs/appliance" } },
      { autogenerate: { directory: "docs/fleet" } },
    ],
  },
  {
    label: "Pools and economics",
    translations: { vi: "Pool và kinh tế" },
    items: [
      { autogenerate: { directory: "docs/pools" } },
      { autogenerate: { directory: "docs/economics" } },
    ],
  },
  {
    label: "Reference",
    translations: { vi: "Tra cứu" },
    items: [{ autogenerate: { directory: "docs/reference" } }],
  },
  {
    label: "Development",
    translations: { vi: "Phát triển" },
    items: [{ autogenerate: { directory: "docs/development" } }],
  },
  { slug: "docs/support" },
];

export default defineConfig({
  site: SITE,
  base: BASE,
  publicDir: "./static",
  trailingSlash: "always",
  build: { format: "directory" },
  vite: {
    server: { allowedHosts: [".e2b.app"] },
    preview: { allowedHosts: [".e2b.app"] },
    build: { commonjsOptions: { include: [/node_modules/, /\/lib\/address\.js$/] } },
  },
  integrations: [
    react(),
    starlight({
      title: "ZMRIG",
      description:
        "Mining documentation in English and Vietnamese, with a transparent and configurable fee policy.",
      defaultLocale: "root",
      locales: {
        root: { label: "English", lang: "en" },
        vi: { label: "Tiếng Việt", lang: "vi" },
      },
      favicon: "/img/favicon.svg",
      logo: {
        light: "./static/img/logo.svg",
        dark: "./static/img/logo-dark.svg",
        alt: "ZMRIG",
      },
      social: [{ icon: "github", label: "GitHub", href: REPO }],
      sidebar,
      customCss: ["./src/css/starlight.css"],
      head: [
        {
          tag: "script",
          attrs: { id: "zm-theme-bootstrap" },
          content: themeBootstrap,
        },
        {
          tag: "meta",
          attrs: {
            name: "zm-theme-presets",
            content: JSON.stringify(PRESETS.themes),
          },
        },
        {
          tag: "meta",
          attrs: {
            name: "theme-color",
            content: "#101713",
            media: "(prefers-color-scheme: dark)",
          },
        },
      ],
      components: {
        Header: "./src/components/starlight/Header.astro",
        ThemeSelect: "./src/components/starlight/ThemeSelect.astro",
      },
      editLink: {
        baseUrl: `${REPO}/edit/BETA/site/`,
      },
      lastUpdated: false,
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      pagination: true,
      pagefind: true,
      expressiveCode: {
        themes: ["github-dark", "github-light"],
        styleOverrides: {
          borderRadius: "0.5rem",
        },
      },
    }),
  ],
});
