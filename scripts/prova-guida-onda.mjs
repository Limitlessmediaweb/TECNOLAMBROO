#!/usr/bin/env node
/**
 * Prova di «Dentro la guida» con la scheda video vera: schermate della sezione in più punti dello scorrimento,
 * a 1440 e 390 px, errori di console e fotogrammi al secondo mentre si scorre.
 * Uso: BASE_URL=http://localhost:3403 node scripts/prova-guida-onda.mjs [prefisso]
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3403").replace(/\/$/, "");
const pref = process.argv[2] ?? "onda";
const DIR = "screenshots/23-12/lavoro";
mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (const [vista, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: vista === "mobile" ? 2 : 1, ...(vista === "mobile" ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })); } catch {} });
  const errori = [];
  page.on("console", (m) => m.type() === "error" && errori.push(m.text()));
  page.on("pageerror", (e) => errori.push(String(e)));
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const geo = await page.evaluate(() => { const r = document.querySelector(".hw-onda").getBoundingClientRect(); return { top: r.top + scrollY, h: r.height, vh: innerHeight }; });
  const passi = vista === "desktop" ? [-0.5, 0, 0.35, 0.7, 1] : [-0.6, -0.15, 0.2, 0.6];
  let i = 0;
  for (const k of passi) {
    const y = Math.round(geo.top + k * (geo.h - geo.vh));
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(i === 0 ? 4500 : 1600);
    await page.screenshot({ path: `${DIR}/${pref}-${vista}-${i}.jpg`, type: "jpeg", quality: 84 });
    i++;
  }
  const pronto = await page.evaluate(() => document.querySelector(".hw-onda-quadro")?.dataset.pronto);
  // fotogrammi al secondo mentre la pagina scorre dentro la sezione (2 secondi)
  const fps = await page.evaluate(async ([top, h, vh]) => {
    const da = top - vh * 0.5, a = top + h - vh * 0.5;
    let n = 0, lunghi = 0, prima = performance.now();
    const t0 = prima;
    await new Promise((fatto) => {
      const giro = (t) => {
        n++;
        if (t - prima > 34) lunghi++;
        prima = t;
        const k = (t - t0) / 2000;
        window.scrollTo(0, da + (a - da) * Math.min(1, k));
        if (k < 1) requestAnimationFrame(giro); else fatto();
      };
      requestAnimationFrame(giro);
    });
    return { fps: Math.round(n / 2), lunghi };
  }, [geo.top, geo.h, geo.vh]);
  console.log(`${vista}: 3D pronto=${pronto} · sezione alta ${Math.round(geo.h)}px · ${fps.fps} fps in scorrimento, ${fps.lunghi} fotogrammi oltre 34 ms · errori console ${errori.length}${errori.length ? " → " + errori.slice(0, 3).join(" | ") : ""}`);
  await ctx.close();
}
await browser.close();
