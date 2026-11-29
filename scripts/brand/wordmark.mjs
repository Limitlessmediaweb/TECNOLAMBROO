// npm run logo:wordmark — public/brand/tecnolambro-wordmark.svg e .png (2400 px) dal logo testuale dell'header
// (src/lib/wordmark.ts): usati da disegno tecnico, PDF nel browser, schede PDF e dati strutturati.
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const ROOT = process.cwd();
const TMP = join(ROOT, "test-output", "wordmark.mjs");
mkdirSync(join(ROOT, "test-output"), { recursive: true });
await build({ entryPoints: [join(ROOT, "src", "lib", "wordmark.ts")], bundle: true, platform: "node", format: "esm", outfile: TMP, logLevel: "warning" });
const { wordmarkFile } = await import(pathToFileURL(TMP).href);
const svg = wordmarkFile();
writeFileSync(join(ROOT, "public", "brand", "tecnolambro-wordmark.svg"), svg);
// PNG con Chromium: rispetta textLength come il browser (librsvg/sharp no)
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 600, height: 112 }, deviceScaleFactor: 4 });
await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
await page.locator("svg").screenshot({ path: join(ROOT, "public", "brand", "tecnolambro-wordmark.png"), omitBackground: true });
await browser.close();
console.log("public/brand/tecnolambro-wordmark.svg + .png");
