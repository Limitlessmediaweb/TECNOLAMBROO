#!/usr/bin/env node
/**
 * Schermate del 20/12/2026 (foto vere del 18/12) in screenshots/20-12/, desktop 1440 e telefono 390:
 * home, /azienda (pagina intera + sezioni con le foto), scheda WR-137, configuratore.
 * Controlla anche immagini rotte (naturalWidth 0), riquadri foto ancora provvisori e alt vuoti.
 *   BASE=https://...vercel.app node scripts/screenshots-20-12.mjs
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3220").replace(/\/$/, "");
const OUT = join(process.cwd(), "screenshots", "20-12");
mkdirSync(OUT, { recursive: true });

const PAGES = [
  ["home", "/"],
  ["azienda", "/azienda"],
  ["scheda-wr137", "/prodotti/guida-flessibile/wr-137"],
  ["configuratore", "/configuratore"],
];
const FORMS = {
  desktop: { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let problemi = 0;
for (const [form, opts] of Object.entries(FORMS)) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const [name, path] of PAGES) {
    await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
    // scorre tutta la pagina: carica le immagini differite e fa partire le animazioni d'entrata
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1200);
    const check = await page.evaluate(() => ({
      rotte: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc),
      altVuoti: [...document.images].filter((i) => i.alt === "" && !i.closest("[aria-hidden=true]") && i.getAttribute("role") !== "presentation" && i.width > 150).map((i) => i.currentSrc.slice(-60)),
      provvisori: [...document.querySelectorAll("[data-photo-slot][data-provisional]")].map((f) => f.getAttribute("data-photo-slot")),
      vuoti: [...document.querySelectorAll(".photo-slot-blank")].length,
    }));
    const msg = `${form.padEnd(7)} ${name.padEnd(14)} rotte=${check.rotte.length} provvisori=[${check.provvisori.join(",")}] riquadri-vuoti=${check.vuoti} alt-vuoti=${check.altVuoti.length}`;
    console.log(msg);
    if (check.rotte.length || check.vuoti) problemi++;
    if (check.rotte.length) console.log("   rotte:", check.rotte);
    if (check.altVuoti.length) console.log("   alt vuoti (miniature decorative?):", check.altVuoti.slice(0, 4));
    await page.screenshot({ path: join(OUT, `${name}-${form}.png`), fullPage: false });
    if (name === "azienda") {
      await page.screenshot({ path: join(OUT, `azienda-${form}-intera.png`), fullPage: true });
      for (const sel of ["#family-title", "#workshop-title", "#officina", "#qualita"]) {
        const sec = page.locator(sel).locator("xpath=ancestor-or-self::section[1]");
        if (await sec.count()) await sec.first().screenshot({ path: join(OUT, `azienda-${form}-${sel.slice(1)}.png`) });
      }
    }
    if (name === "home") {
      const why = page.locator('[data-photo-slot="collaudo"]').locator("xpath=ancestor::section[1]");
      if (await why.count()) await why.first().screenshot({ path: join(OUT, `home-${form}-foto.png`) });
    }
  }
  if (errors.length) {
    problemi++;
    console.error(`${form}: errori in pagina`, errors.slice(0, 5));
  }
  await ctx.close();
}
await browser.close();
process.exit(problemi ? 1 : 0);
