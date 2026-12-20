#!/usr/bin/env node
/**
 * Schermate di controllo del lavoro SEO del 20/12/2026: card con l'invito «3D» (ora dal CSS), testo nuovo
 * sotto «Settori» in home, blocco «In breve» nelle famiglie, tabella Transizioni in /prodotti, flange cliccabili.
 *   BASE_URL=http://localhost:3311 node scripts/screenshots-seo-20-12.mjs
 * Uscita: screenshots/20-12-seo/*.png
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3311").replace(/\/$/, "");
const OUT = "screenshots/20-12-seo";
mkdirSync(OUT, { recursive: true });

const SHOTS = [
  { nome: "home-prodotti", path: "/", sel: "#prodotti-principali" },
  { nome: "home-settori", path: "/", sel: "[aria-labelledby=hv-sectors]" },
  { nome: "prodotti-transizioni", path: "/prodotti", sel: "[data-family-block=transition]" },
  { nome: "prodotti-twist", path: "/prodotti", sel: "[data-family-block=twist]" },
  { nome: "famiglia-pressurizzatori-intro", path: "/prodotti/pressurizzatori", sel: "[data-family-intro]" },
  { nome: "famiglia-twist-flange", path: "/prodotti/twist", sel: "[data-scheda]" },
  { nome: "de-famiglia-spessori-intro", path: "/de/produkte/distanzstuecke", sel: "[data-family-intro]" },
  { nome: "zh-home-settori", path: "/zh", sel: "[aria-labelledby=hv-sectors]" },
];

const browser = await chromium.launch();
try {
  for (const vp of [
    { tipo: "desktop", width: 1440, height: 900 },
    { tipo: "mobile", width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, reducedMotion: "reduce" });
    for (const s of SHOTS) {
      const res = await page.goto(BASE + s.path, { waitUntil: "networkidle" });
      if (res?.status() !== 200) {
        console.log(`${res?.status()} ${s.path}`);
        continue;
      }
      // il sito rivela i blocchi allo scorrimento: si forza la visibilità per la schermata
      await page.addStyleTag({ content: "[data-rv],[data-rv] *{opacity:1!important;transform:none!important}" });
      const el = page.locator(s.sel).first();
      if (!(await el.count())) {
        console.log(`manca ${s.sel} in ${s.path}`);
        continue;
      }
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await el.screenshot({ path: `${OUT}/${s.nome}-${vp.tipo}.png` });
      console.log(`ok ${s.nome}-${vp.tipo}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
