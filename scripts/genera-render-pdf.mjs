#!/usr/bin/env node
/**
 * Render 3D ombreggiati delle 37 flange rifatte dai nostri disegni, per i PDF (disegno e scheda):
 *   src/3d/disegno/render/{id}.jpg   (fondo #f3f5f7, ~1200 px)
 * Stesso motore e stessi modelli del visore del sito, aperti in Chromium (Playwright).
 * Si lancia a mano quando cambiano le quote, poi commit (su Vercel non c'è Chromium):
 *   npm run genera:render-pdf
 */
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const OUT = join(ROOT, "src", "3d", "disegno", "render");
const TMP = join(ROOT, "test-output", "3d-render-pdf");
const t0 = Date.now();
mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });

// elenco degli id: dal file dei disegni interni
await build({ entryPoints: [join(ROOT, "scripts", "3d", "miniature-entry.ts")], bundle: true, platform: "browser", format: "iife", outfile: join(TMP, "render.js"), alias: { "@": join(ROOT, "src") }, logLevel: "warning" });
await build({ stdin: { contents: `export { DISEGNI } from "@/3d/disegni-interni";`, resolveDir: ROOT, loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile: join(TMP, "ids.mjs"), alias: { "@": join(ROOT, "src") }, logLevel: "warning" });
const { DISEGNI } = await import(`${pathToFileURL(join(TMP, "ids.mjs")).href}?t=${t0}`);
const ids = DISEGNI.map((d) => d.id);
writeFileSync(join(TMP, "render.html"), `<!doctype html><meta charset="utf-8"><body><script src="render.js"></script></body>`);

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files"] });
const page = await browser.newPage();
const errori = [];
page.on("pageerror", (e) => errori.push(e.message));
await page.goto(pathToFileURL(join(TMP, "render.html")).href);
await page.waitForFunction(() => typeof window.__scatta === "function", null, { timeout: 30000 });
let peso = 0;
for (const id of ids) {
  try {
    const url = await page.evaluate(([i, w, h]) => window.__scatta(i, w, h), [id, 1800, 1350]);
    const png = Buffer.from(url.split(",")[1], "base64");
    const pezzo = await sharp(png).trim({ threshold: 1 }).resize(1100, 760, { fit: "inside" }).toBuffer();
    const jpg = await sharp({ create: { width: 1240, height: 880, channels: 3, background: "#f3f5f7" } })
      .composite([{ input: pezzo, gravity: "centre" }])
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();
    writeFileSync(join(OUT, `${id}.jpg`), jpg);
    peso += jpg.length;
  } catch (e) {
    errori.push(`${id}: ${e?.message ?? e}`);
  }
}
await browser.close();
console.log(`genera:render-pdf · ${ids.length} flange · ${(peso / 1024).toFixed(0)} kB · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (errori.length) {
  console.error("Errori:", errori);
  process.exit(1);
}
