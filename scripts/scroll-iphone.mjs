// Salti durante lo scroll da telefono (emulazione iPhone 13): somma dei layout shift e salti di
// posizione (la pagina non deve spostarsi da sola tra uno scroll e l'altro).
// Uso: node scripts/scroll-iphone.mjs <url>
import { chromium, devices } from "playwright";
const url = process.argv[2] ?? "http://localhost:3330/";
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 13"], locale: "it-IT" });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("tl-intro-seen", "1");
  } catch {}
  window.__shifts = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__shifts.push({ v: e.value, t: Math.round(e.startTime), src: e.sources?.map((s) => s.node?.className || s.node?.nodeName).join(",") });
  }).observe({ type: "layout-shift", buffered: true });
});
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "load" });
await page.waitForTimeout(2500);
const no = page.getByRole("button", { name: /Rifiuta/ });
if (await no.count()) await no.first().click().catch(() => {});
let jumps = 0;
const h = await page.evaluate(() => document.documentElement.scrollHeight);
for (let y = 0; y < h; y += 500) {
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(350);
  const a = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(250);
  const b = await page.evaluate(() => window.scrollY);
  if (Math.abs(b - a) > 2) jumps++;
}
const shifts = await page.evaluate(() => window.__shifts);
const sum = shifts.reduce((s, e) => s + e.v, 0);
console.log(JSON.stringify({ url, altezza: h, salti: jumps, cls: +sum.toFixed(4), shift: shifts.filter((s) => s.v > 0.001).slice(0, 8) }));
await browser.close();
