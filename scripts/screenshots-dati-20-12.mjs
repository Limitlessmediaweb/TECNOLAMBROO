#!/usr/bin/env node
/**
 * Schermate prima/dopo dell'allineamento dati alla tabella della ditta (20/12/2026), in screenshots/20-12-dati/.
 *   FASE=prima|dopo BASE=http://localhost:3230 node scripts/screenshots-dati-20-12.mjs
 * Scheda WR-137, configuratore (scelta della misura/banda e riepilogo), pagina seamless, pagina twistabile.
 * Stampa anche i testi «GHz» e «dB/m» trovati in pagina, per confrontare i numeri prima/dopo.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3230").replace(/\/$/, "");
const FASE = process.env.FASE ?? "prima";
const OUT = join(process.cwd(), "screenshots", "20-12-dati");
mkdirSync(OUT, { recursive: true });

const PAGES = [
  ["scheda-wr137", "/prodotti/guida-flessibile/wr-137"],
  ["configuratore", "/configuratore"],
  ["seamless", "/prodotti/guida-flessibile-seamless"],
  ["twistabile", "/prodotti/guida-flessibile-twistabile"],
];

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
const page = await ctx.newPage();
const testi = {};
for (const [name, path] of PAGES) {
  await page.goto(BASE + path, { waitUntil: "load", timeout: 120000 });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, `${name}-${FASE}.png`), fullPage: true });
  if (name === "configuratore") {
    // passo della misura (banda) e riepilogo, con una twistabile WR-137 già scelta dall'URL
    await page.goto(BASE + "/configuratore?tipo=twistabile&wr=137&l=600", { waitUntil: "load", timeout: 120000 });
    await page.waitForTimeout(2500);
    const conf = page.locator("[data-premium-configurator]");
    for (const [tab, file] of [["size", "banda"], ["final", "riepilogo"]]) {
      const b = page.locator(`[data-step-tab="${tab}"]`);
      if (await b.count()) {
        await b.first().click();
        await page.waitForTimeout(1200);
        await conf.screenshot({ path: join(OUT, `configuratore-${file}-${FASE}.png`) });
      }
    }
  }
  testi[name] = await page.evaluate(() => {
    // (configuratore: testi del riepilogo, l'ultimo passo aperto)
    const out = new Set();
    for (const el of document.querySelectorAll("td, dd, span, li, p")) {
      const t = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t.length < 90 && /GHz|dB\/m|VSWR/.test(t) && el.children.length < 3) out.add(t);
    }
    return [...out];
  });
  console.log(`${name}: ${testi[name].length} testi con GHz/dB/m`);
}
writeFileSync(join(OUT, `testi-${FASE}.json`), JSON.stringify(testi, null, 2));
await browser.close();
