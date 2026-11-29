// Errori e avvisi di console su alcune pagine (desktop e iPhone). Uso: node scripts/console-check.mjs <base>
import { chromium, devices } from "playwright";
const base = process.argv[2] ?? "http://localhost:3330";
const out = [];
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [vw, opts] of [["1440", { viewport: { width: 1440, height: 900 } }], ["390", { ...devices["iPhone 13"] }]]) {
  const ctx = await browser.newContext({ ...opts, locale: "it-IT" });
  for (const path of ["/", "/prodotti", "/azienda", "/configuratore", "/contatti"]) {
    const page = await ctx.newPage();
    page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && out.push(`[${vw} ${path}] ${m.type()}: ${m.text().slice(0, 160)}`));
    page.on("pageerror", (e) => out.push(`[${vw} ${path}] pageerror: ${e.message}`));
    await page.goto(base + path, { waitUntil: "load", timeout: 45000 });
    for (let y = 0; y < 12; y++) {
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(1500);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(out.length ? [...new Set(out)].join("\n") : "Console pulita");
