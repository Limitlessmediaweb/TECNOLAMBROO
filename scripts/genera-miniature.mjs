#!/usr/bin/env node
/**
 * Miniature WebP di ogni prodotto e di ogni flangia, dagli STESSI modelli del visore 3D:
 *   public/download/miniature/{id}.webp   (640 × 480, sfondo trasparente)
 * Si usano nelle griglie al posto del 3D live (mai un canvas WebGL per ogni card).
 *
 * Non serve il sito avviato: lo script impacchetta il motore 3D in una pagina minima e la apre in
 * Chromium (Playwright). Va lanciato a mano quando cambiano pezzi, flange o misure, poi commit:
 *   npm run genera:miniature
 */
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const OUT = join(ROOT, "public", "download", "miniature");
const TMP = join(ROOT, "test-output", "3d-miniature");
const [W, H] = [640, 480];
const t0 = Date.now();

mkdirSync(TMP, { recursive: true });
mkdirSync(OUT, { recursive: true });
await build({
  entryPoints: [join(ROOT, "scripts", "3d", "miniature-entry.ts")],
  bundle: true,
  platform: "browser",
  format: "iife",
  outfile: join(TMP, "miniature.js"),
  alias: { "@": join(ROOT, "src") },
  logLevel: "warning",
});
writeFileSync(join(TMP, "miniature.html"), `<!doctype html><meta charset="utf-8"><body><script src="miniature.js"></script></body>`);

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files"] });
const page = await browser.newPage();
const errori = [];
page.on("pageerror", (e) => errori.push(e.message));
page.on("console", (m) => m.type() === "error" && errori.push(m.text()));
await page.goto(pathToFileURL(join(TMP, "miniature.html")).href);
await page.waitForFunction(() => typeof window.__scatta === "function", null, { timeout: 30000 });
const voci = await page.evaluate(() => window.__voci);

for (const f of readdirSync(OUT)) if (f.endsWith(".webp")) rmSync(join(OUT, f));
let peso = 0;
for (const v of voci) {
  try {
    // resa al doppio e ridotta: bordi puliti
    const url = await page.evaluate(([id, w, h]) => window.__scatta(id, w, h), [v.id, W * 2, H * 2]);
    const png = Buffer.from(url.split(",")[1], "base64");
    const ritaglio = await sharp(png).trim({ threshold: 1 }).toBuffer();
    const webp = await sharp(ritaglio)
      .resize(W - 48, H - 48, { fit: "inside" })
      .extend({ top: 0, bottom: 0, left: 0, right: 0, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer()
      .then((b) => sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: b, gravity: "centre" }]).webp({ quality: 84 }).toBuffer());
    writeFileSync(join(OUT, `${v.file}.webp`), webp);
    peso += webp.length;
  } catch (e) {
    errori.push(`${v.id}: ${e?.message ?? e}`);
  }
}
await browser.close();
console.log(`genera:miniature · ${voci.length} voci · ${(peso / 1024).toFixed(0)} kB in totale · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (errori.length) {
  console.error("Errori:", errori);
  process.exit(1);
}
