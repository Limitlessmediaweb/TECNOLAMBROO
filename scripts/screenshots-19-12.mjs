#!/usr/bin/env node
/**
 * Schermate delle migliorie del 19/12/2026 (sito avviato, BASE=http://localhost:3219) in screenshots/19-12/:
 * passo Trattamenti del configuratore (twistabile con guaina fissa, seamless con la scelta), scheda della
 * twistabile, pagina Azienda. Uso: BASE=http://localhost:3219 node scripts/screenshots-19-12.mjs
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.BASE ?? "http://localhost:3219";
const OUT = join(process.cwd(), "screenshots", "19-12");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

async function finishStep(query, file) {
  await page.goto(`${BASE}/configuratore?${query}`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.click('[data-step-tab="finish"]', { timeout: 15000 });
  await page.waitForSelector('[data-step-panel="finish"]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const panel = page.locator('[data-step-panel="finish"]');
  await panel.screenshot({ path: join(OUT, file) });
  const text = await panel.innerText();
  console.log(`${file}: guaina fissa=${(await page.$('[data-jacket="fixed"]')) !== null}, scelta guaina=${(await page.$('[data-jacket="on"]')) !== null}`);
  return text;
}

const tw = await finishStep("tipo=twistabile&wr=90", "configuratore-twistabile-trattamenti.png");
const sm = await finishStep("tipo=seamless&wr=90", "configuratore-seamless-trattamenti.png");
for (const [n, t] of [["twistabile", tw], ["seamless", sm]]) {
  // le descrizioni tolte non devono più comparire
  for (const vecchio of ["Bagno d", "Lucidato a specchio", "Strato di stagno", "dove passa il segnale", "Passivazione protettiva"]) {
    if (t.includes(vecchio)) console.error(`  ✗ ${n}: c'è ancora «${vecchio}»`);
  }
}

const twHref = "/prodotti/guida-flessibile-twistabile";
if (twHref) {
  await page.goto(new URL(twHref, BASE).toString(), { waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(OUT, "scheda-twistabile.png"), fullPage: false });
  const mat = await page.locator("body").innerText();
  console.log(`scheda twistabile: guaina inclusa=${/sempre inclusa/i.test(mat)}, title=«${await page.title()}»`);
  const ld = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => JSON.parse(x.textContent ?? "{}")["@type"]));
  console.log(`  JSON-LD: ${ld.join(", ")}`);
}

await page.goto(`${BASE}/azienda`, { waitUntil: "load" });
await page.waitForTimeout(800);
await page.screenshot({ path: join(OUT, "azienda.png"), fullPage: false });

await page.goto(`${BASE}/`, { waitUntil: "load" });
console.log(`home title=«${await page.title()}»`);

if (errors.length) console.error("Errori in pagina:", errors.slice(0, 5));
await browser.close();
