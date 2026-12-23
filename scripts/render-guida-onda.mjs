#!/usr/bin/env node
/**
 * Immagine statica di «Dentro la guida» (home, 23/12/2026), presa dal 3D vero con la scheda video:
 *   public/home/guida-onda-{720,1200}.webp → la guida WR-90 già aperta, con l'onda TE10 dentro
 * È quello che vede chi non può avere il 3D (riduci movimento, risparmio dati, telefoni deboli, nessuna scheda video).
 * Serve il server di SVILUPPO acceso (window.__tlGuidaFoto in produzione non c'è) e un PC con scheda video.
 * Uso: BASE=http://localhost:3140 node scripts/render-guida-onda.mjs [avanzamento=0.6]
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3140").replace(/\/$/, "");
const AVANZAMENTO = Number(process.argv[2] ?? 0.6);
const OUT = join(process.cwd(), "public", "home");

const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.error("errore pagina:", e.message));
await page.goto(`${BASE}/`, { waitUntil: "load" });
await page.evaluate(() => document.querySelector(".hw-onda")?.scrollIntoView());
await page.waitForFunction(() => typeof window.__tlGuidaFoto === "function", null, { timeout: 90000 });
const url = await page.evaluate((k) => window.__tlGuidaFoto(2400, 1920, k), AVANZAMENTO);
const png = Buffer.from(url.split(",")[1], "base64");
for (const w of [720, 1200]) {
  const info = await sharp(png).resize(w, Math.round(w * 0.8)).webp({ quality: 80, alphaQuality: 88 }).toFile(join(OUT, `guida-onda-${w}.webp`));
  console.log(`guida-onda-${w}.webp`, Math.round(info.size / 1024), "KB");
}
await browser.close();
