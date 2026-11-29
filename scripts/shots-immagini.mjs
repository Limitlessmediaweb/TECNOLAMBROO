// Screenshot 1440 e 390 (iPhone) delle pagine toccate dalle immagini nuove + errori di console.
// Uso: node scripts/shots-immagini.mjs <base-url> [cartella]
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.argv[2] ?? "http://localhost:3330";
const dir = process.argv[3] ?? "screenshots/immagini-29-11";
mkdirSync(dir, { recursive: true });
const pages = [["home", "/"], ["prodotti", "/prodotti"], ["azienda", "/azienda"]];
const errors = [];
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
for (const [vw, opts] of [["1440", { viewport: { width: 1440, height: 900 } }], ["390", { ...devices["iPhone 13"] }]]) {
  const ctx = await browser.newContext({ ...opts, locale: "it-IT" });
  await ctx.addInitScript(() => { try { localStorage.setItem("tl-intro-seen", "1"); } catch {} });
  for (const [name, path] of pages) {
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`[${vw} ${name}] ${m.type()}: ${m.text()}`); });
    page.on("pageerror", (e) => errors.push(`[${vw} ${name}] pageerror: ${e.message}`));
    await page.goto(base + path, { waitUntil: "load" });
    const no = page.getByRole("button", { name: /Rifiuta/ });
    if (await no.count()) await no.first().click().catch(() => {});
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${dir}/${name}-${vw}-top.png` });
    // scorre tutta la pagina a scatti per far partire lazy-load e video, poi foto per sezione
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    const step = Math.round((opts.viewport?.height ?? 844) * 0.8);
    let i = 0;
    for (let y = 0; y < h; y += step) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y);
      await page.waitForTimeout(450);
      if (name !== "home" || y > h * 0.55) {
        if (i % 2 === 0) await page.screenshot({ path: `${dir}/${name}-${vw}-${String(i).padStart(2, "0")}.png` });
      }
      i++;
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "Nessun errore/avviso in console");
