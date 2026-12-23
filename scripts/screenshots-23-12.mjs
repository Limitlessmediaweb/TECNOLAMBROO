#!/usr/bin/env node
/**
 * Schermate delle pagine interne «wow» (23/12/2026): pagina intera a 1440 e 390 px, errori di console,
 * scorrimento orizzontale. Uso:
 *   BASE_URL=http://localhost:3421 node scripts/screenshots-23-12.mjs <prefisso> [chromium|firefox] [pagina,pagina…]
 * Uscita: screenshots/23-12/<prefisso>-<pagina>-<desktop|mobile>.jpg
 */
import { chromium, firefox } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3421").replace(/\/$/, "");
const prefisso = process.argv[2] ?? "dopo";
const motore = process.argv[3] === "firefox" ? firefox : chromium;
const PAGINE = {
  home: "/",
  azienda: "/azienda",
  prodotti: "/prodotti",
  "famiglia-twistabile": "/prodotti/guida-flessibile-twistabile",
  "famiglia-curve": "/prodotti/curve",
  "flessibile-wr90": "/prodotti/guida-flessibile/wr-90",
  "su-misura": "/su-misura",
  flange: "/flange",
  "flangia-ubr100": "/flange/UBR-100",
  configuratore: "/configuratore",
  contatti: "/contatti",
  richiesta: "/shop/richiesta",
  privacy: "/privacy",
  "en-home": "/en",
  "de-home": "/de",
};
const scelte = process.argv[4] ? process.argv[4].split(",") : Object.keys(PAGINE);
const DIR = "screenshots/23-12";
// FERMA=1: «riduci movimento». La pagina intera si fotografa così: le entrate legate allo scroll (view()) restano
// a zero per tutto ciò che è fuori dallo schermo, e nella foto a pagina intera sembrerebbero buchi.
const FERMA = process.env.FERMA === "1";
// nasconde l'avviso dei cookie (scelta già fatta), così non copre le schermate
const SENZA_AVVISO = () => { try { localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })); } catch {} };
mkdirSync(DIR, { recursive: true });

const browser = await motore.launch();
let problemi = 0;
for (const [vista, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: FERMA ? "reduce" : "no-preference", ...(vista === "mobile" && motore === chromium ? { isMobile: true, hasTouch: true } : {}) });
  for (const nome of scelte) {
    const page = await ctx.newPage();
    await page.addInitScript(SENZA_AVVISO);
    const errori = [];
    page.on("console", (m) => m.type() === "error" && errori.push(m.text()));
    page.on("pageerror", (e) => errori.push(String(e)));
    const r = await page.goto(BASE + PAGINE[nome], { waitUntil: "networkidle", timeout: 90000 }).catch((e) => ({ status: () => `ERR ${e.message}` }));
    // scorre tutta la pagina: carica le immagini differite e fa partire le entrate
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += 600) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await page.waitForTimeout(90);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    const largo = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await page.screenshot({ path: `${DIR}/${prefisso}-${nome}-${vista}.jpg`, fullPage: true, type: "jpeg", quality: 72 });
    await page.screenshot({ path: `${DIR}/${prefisso}-${nome}-${vista}-alto.jpg`, type: "jpeg", quality: 80 });
    if (errori.length || largo > 1) problemi++;
    console.log(`${vista} ${nome}: ${r.status()} · alta ${alto}px · scorrimento orizzontale ${largo}px · errori console ${errori.length}${errori.length ? " → " + errori.slice(0, 3).join(" | ") : ""}`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(problemi ? `ATTENZIONE: ${problemi} pagine con problemi` : "tutto pulito");
