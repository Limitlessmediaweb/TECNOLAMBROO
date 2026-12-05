#!/usr/bin/env node
/**
 * Immagini statiche della home (05/12/2026), prese dal 3D vero con la scheda video:
 *   public/home/hero-pezzo-{640,1200}.{avif,webp}  → il pezzo dell'hero nella posa di partenza
 *   src/components/home/hero-traccia.json           → il percorso dell'impulso luminoso sopra il poster
 *   public/home/config-pezzo.webp                   → il pezzo della sezione «Configuratore»
 * Sono quello che vede chi non ha una scheda video (o prima che parta il 3D).
 *
 * Serve il server di SVILUPPO acceso (lo scatto dell'hero usa window.__tlHeroFoto, che in produzione
 * non c'è) e un PC con scheda video (Chromium senza finestra, con la scheda video vera).
 * Uso: BASE=http://localhost:3140 node scripts/render-home-v5.mjs [--prove]
 */
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3140").replace(/\/$/, "");
const OUT = join(process.cwd(), "public", "home");
const PROVE = process.argv.includes("--prove");
mkdirSync(OUT, { recursive: true });

/** Pezzo della sezione «Configuratore»: flessibile twistabile argentata, corta, con le due flange. */
const CONFIG = { prodottoId: "twistabile", wr: "WR-90", parametri: { lunghezza: 150 }, flangiaA: "UBR-100", flangiaB: "UBR-100", finitureInterne: ["interno-argentatura"], finitureEsterne: ["esterno-argentatura"] };

const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
page.on("pageerror", (e) => console.error("errore pagina:", e.message));
await page.goto(`${BASE}/`, { waitUntil: "load" });
const gpu = await page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl2");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : "?";
});
console.log("scheda video:", gpu);
if (/swiftshader|llvmpipe|software/i.test(String(gpu))) {
  console.error("Nessuna scheda video vera: le immagini non si possono generare su questo PC.");
  await browser.close();
  process.exit(1);
}

const png = (url) => Buffer.from(url.split(",")[1], "base64");

// 1) hero
await page.waitForFunction(() => typeof window.__tlHeroFoto === "function", null, { timeout: 60000 });
const hero = png(await page.evaluate(() => window.__tlHeroFoto(1600, 1600)));
for (const w of [640, 1200]) {
  await sharp(hero).resize(w, w).avif({ quality: w === 640 ? 52 : 50, effort: 6 }).toFile(join(OUT, `hero-pezzo-${w}.avif`));
  await sharp(hero).resize(w, w).webp({ quality: 78, alphaQuality: 90 }).toFile(join(OUT, `hero-pezzo-${w}.webp`));
}
// percorso dell'impulso sopra il poster: l'asse della guida nella stessa posa (src/components/home/hero-traccia.json)
const traccia = await page.evaluate(() => window.__tlHeroTraccia());
if (traccia.length > 1) writeFileSync(join(process.cwd(), "src", "components", "home", "hero-traccia.json"), JSON.stringify(traccia));
console.log("hero ok, traccia", traccia.length, "punti");

// 2) pezzo del configuratore: il motore condiviso si crea quando le card entrano nello schermo
await page.evaluate(() => document.querySelector("#prodotti-principali")?.scrollIntoView());
await page.waitForFunction(() => Boolean(window.__tl3d), null, { timeout: 60000 });
// stile «vetrina»: luce da studio scura e riflessi sul metallo, come il 3D delle card (la sezione ha il fondo scuro)
const scatta = (config, w, h) => page.evaluate(([c, w, h]) => window.__tl3d.scatta(c, { larghezza: w, altezza: h, vista: "iso", trasparente: true, stile: "vetrina" }), [config, w, h]);
await sharp(png(await scatta(CONFIG, 2100, 1500))).resize(1400, 1000).webp({ quality: 80, alphaQuality: 90 }).toFile(join(OUT, "config-pezzo.webp"));
console.log("config ok");

if (PROVE) {
  // prove di altri pezzi per scegliere (test-output/home-v5/)
  const dir = join(process.cwd(), "test-output", "home-v5");
  mkdirSync(dir, { recursive: true });
  await sharp(hero).resize(800, 800).flatten({ background: "#0a1622" }).png().toFile(join(dir, "hero.png"));
  await sharp(join(OUT, "config-pezzo.webp")).resize(800).flatten({ background: "#0a1622" }).png().toFile(join(dir, "config.png"));
}
await browser.close();
