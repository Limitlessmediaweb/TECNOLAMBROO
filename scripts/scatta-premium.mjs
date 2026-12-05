#!/usr/bin/env node
/**
 * Schermate di controllo: node scripts/scatta-premium.mjs <url-relativo> <nome> [larghezze=375,1440] [--pagina] [--gpu] [--attesa=ms]
 * Salva in test-output/premium/<nome>-<larghezza>.png. BASE=http://localhost:3471
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3471").replace(/\/$/, "");
const [percorso = "/", nome = "pagina", larghezze = "375,1440"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const opz = process.argv.filter((a) => a.startsWith("--"));
const gpu = opz.includes("--gpu") ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [];
const attesa = Number(opz.find((o) => o.startsWith("--attesa="))?.split("=")[1] ?? 1800);
const dir = process.env.OUT ?? "test-output/premium";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: gpu });
for (const w of larghezze.split(",").map(Number)) {
  const h = w < 500 ? 812 : w < 1000 ? 1024 : 900;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, isMobile: w < 500, hasTouch: w < 500 });
  const page = await ctx.newPage();
  const errori = [];
  page.on("console", (m) => m.type() === "error" && errori.push(m.text()));
  page.on("pageerror", (e) => errori.push(String(e)));
  if (opz.includes("--consenso")) await ctx.addInitScript(() => { try { localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })); } catch {} });
  await page.goto(BASE + percorso, { waitUntil: "load" });
  await page.waitForTimeout(attesa);
  if (opz.includes("--scorri")) {
    // scende a passi fino in fondo (le sezioni entrano con IntersectionObserver) e torna su
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 400));
    });
  }
  await page.screenshot({ path: `${dir}/${nome}-${w}.png`, fullPage: opz.includes("--pagina") });
  const sfora = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(`${nome}-${w}.png`, errori.length ? `ERRORI: ${errori.slice(0, 3).join(" | ")}` : "0 errori", sfora > 0 ? `SFORA di ${sfora}px` : "");
  await ctx.close();
}
await browser.close();
