// Screenshot del 29/11/2026 (base buona + immagini): hero, card prodotti, Chi siamo, home intera e
// datasheet del configuratore a 390, 1024 e 1440 px.
// Uso: node scripts/screenshots-immagini.mjs [http://localhost:3330] [cartella di uscita]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.argv[2] ?? "http://localhost:3330";
const OUT = process.argv[3] ?? join(process.cwd(), "screenshots", "immagini-29-11");
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const shot = async ({ w, h, mobile = false, reduce = false, path = "/it", name, run }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, reducedMotion: reduce ? "reduce" : "no-preference" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tl-intro-seen", "1");
      localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
    } catch {}
  });
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelector("[data-cookie-banner], #cookie-banner")?.remove());
  await run(page, (n) => join(OUT, `${n}.png`));
  await ctx.close();
  console.log("ok", name, w);
};

/** scorre tutta la pagina per far caricare le immagini lazy */
const warm = async (page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await page.waitForTimeout(1200);
};

for (const [w, h, mobile] of [
  [390, 844, true],
  [1024, 768, false],
  [1440, 900, false],
]) {
  await shot({ w, h, mobile, name: "hero", run: async (page, f) => page.screenshot({ path: f(`${w}-1-hero`) }) });
  await shot({
    w, h, mobile, reduce: true, name: "sezioni",
    run: async (page, f) => {
      await warm(page);
      await page.locator("#hx-products").locator("xpath=ancestor::section").screenshot({ path: f(`${w}-2-prodotti`) });
      await page.locator("#hx-about").locator("xpath=ancestor::section").screenshot({ path: f(`${w}-3-chi-siamo`) });
      await page.locator(".hx").screenshot({ path: f(`${w}-4-home-sezioni`) });
    },
  });
  await shot({
    w, h, mobile, path: "/it/configuratore?tipo=curva&piano=E&wr=90&f1=UBR100&f2=PDR100", name: "configuratore",
    run: async (page, f) => {
      await page.waitForSelector('.p3d-stage[data-stage-state="ready"]', { timeout: 90000 }).catch(() => {});
      await page.waitForTimeout(1500);
      await page.screenshot({ path: f(`${w}-5-configuratore`), fullPage: false });
    },
  });
}
await browser.close();
