#!/usr/bin/env node
/**
 * Configuratore: a ogni «Continua» / «Indietro» il titolo del nuovo passo deve essere subito visibile,
 * sotto la testata fissa (e, su telefono, sotto il 3D fisso). Prova a 375, 768 e 1440 px, scegliendo
 * anche una delle ultime flange dell'elenco (la pagina è scesa molto: è il caso che si rompeva).
 *   BASE=http://localhost:3471 node scripts/prova-passi.mjs [cartella-schermate]
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3471").replace(/\/$/, "");
const OUT = process.argv[2] ?? join("test-output", "premium");
mkdirSync(OUT, { recursive: true });
let falliti = 0;
// GPU=1 usa la scheda video vera (così nelle schermate si vede il 3D); senza, WebGL in software
const browser = await chromium.launch({ args: process.env.GPU === "1" ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

for (const [w, h] of [[375, 812], [768, 1024], [1440, 900]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, deviceScaleFactor: w < 800 ? 2 : 1 });
  await ctx.addInitScript(() => localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })));
  const page = await ctx.newPage();
  const errori = [];
  page.on("pageerror", (e) => errori.push(String(e)));
  await page.goto(`${BASE}/configuratore`, { waitUntil: "load" });
  await page.waitForSelector("[data-premium-configurator]");
  await page.waitForTimeout(1500);
  const passo = () => page.getAttribute("[data-premium-configurator]", "data-step");
  // fine dello scorrimento: la posizione resta ferma per 250 ms
  const fermo = () => page.evaluate(() => new Promise((ok) => { let y = -1, n = 0; const t = setInterval(() => { if (window.scrollY === y) { if (++n >= 5) { clearInterval(t); ok(); } } else { y = window.scrollY; n = 0; } }, 50); }));
  const misura = async (azione) => {
    await fermo();
    const m = await page.evaluate(() => {
      const t = document.querySelector("[data-step-title]").getBoundingClientRect();
      const header = document.querySelector("header.fixed").getBoundingClientRect().bottom;
      const stage = document.querySelector(".p3d-stage").getBoundingClientRect();
      const telefono = window.matchMedia("(max-width: 1023px)").matches;
      const sopra = telefono ? Math.max(header, stage.bottom) : header;
      return { top: Math.round(t.top), bottom: Math.round(t.bottom), sopra: Math.round(sopra), vh: window.innerHeight, fuoco: document.activeElement?.hasAttribute("data-step-title") };
    });
    const ok = m.top >= m.sopra - 1 && m.bottom <= m.vh * 0.8 && m.top - m.sopra < 220;
    if (!ok) falliti++;
    console.log(`  ${ok ? "✓" : "✗"} ${w}px ${azione} → passo «${await passo()}»: titolo a ${m.top}px (area libera da ${m.sopra}px, schermo ${m.vh}px)${m.fuoco ? ", fuoco sul titolo" : ""}`);
  };
  console.log(`\n${w}×${h}`);
  let scattato = false;
  for (let i = 0; i < 8; i++) {
    const id = await passo();
    if (id === "final") break;
    if (id === "flange1" || id === "flange2") {
      // una delle ultime flange: la pagina scende in fondo all'elenco
      const flange = page.locator("[data-flange]");
      const n = await flange.count();
      if (n > 0) {
        const scelta = flange.nth(Math.max(0, n - 2));
        await scelta.scrollIntoViewIfNeeded();
        await scelta.click();
        await page.waitForTimeout(400);
      }
    }
    const next = page.locator("[data-next]");
    await next.scrollIntoViewIfNeeded();
    if (await next.isDisabled()) { console.log(`  (passo «${id}»: Continua non attivo, mi fermo)`); break; }
    await next.click();
    await misura(`Continua da «${id}»`);
    if (id === "flange1" && !scattato) {
      scattato = true;
      await page.screenshot({ path: join(OUT, `configuratore-dopo-continua-${w}.png`) });
    }
  }
  for (let i = 0; i < 2; i++) {
    const prev = page.locator("[data-prev]");
    await prev.scrollIntoViewIfNeeded();
    await prev.click();
    await misura("Indietro");
  }
  if (errori.length) { falliti++; console.log("  ✗ errori:", errori.slice(0, 3).join(" | ")); }
  await ctx.close();
}
await browser.close();
console.log(falliti ? `\n${falliti} controlli falliti` : "\nTutti i passi a posto");
process.exit(falliti ? 1 : 0);
