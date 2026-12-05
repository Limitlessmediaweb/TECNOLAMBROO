#!/usr/bin/env node
/**
 * Verifica del JavaScript rinviato dopo il primo fotogramma (scripts/script-dopo-primo-fotogramma.mjs):
 * nessuno script esterno parte prima del primo disegno, la pagina si idrata lo stesso, un clic fatto subito
 * (prima dell'idratazione) sul banner non si perde, il menu da telefono si apre, nessun errore in console,
 * nessuno spostamento di layout.
 *   BASE=http://localhost:3481 node scripts/verifica-rinvio-script.mjs
 */
import { chromium } from "playwright";
const BASE = (process.env.BASE ?? "http://localhost:3481").replace(/\/$/, "");
const browser = await chromium.launch();
let errori = 0;
const ko = (m) => { errori++; console.log("  ✗ " + m); };
const ok = (m) => console.log("  ✓ " + m);
for (const [nome, vp, mobile] of [["telefono 375×667", { width: 375, height: 667 }, true], ["PC 1440×900", { width: 1440, height: 900 }, false]]) {
  for (const percorso of ["/", "/configuratore", "/en", "/prodotti", "/contatti"]) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    const page = await ctx.newPage();
    const console_ = [];
    page.on("console", (m) => { if (m.type() === "error") console_.push(m.text()); });
    page.on("pageerror", (e) => console_.push("pageerror: " + e.message));
    await page.goto(BASE + percorso, { waitUntil: "load" });
    console.log(`${nome} ${percorso}`);
    // idratazione: il banner risponde al clic (gestore React) entro pochi secondi
    await page.locator("[data-consent-reject]").click({ timeout: 8000 }).catch(() => ko("il pulsante Rifiuta non si clicca"));
    await page.waitForFunction(() => document.documentElement.dataset.consentDone === "1" || !document.querySelector("[data-consent-banner]") || getComputedStyle(document.querySelector("[data-consent-banner]")).display === "none", null, { timeout: 8000 }).then(() => ok("banner: Rifiuta funziona (pagina idratata)"), () => ko("banner ancora aperto dopo Rifiuta"));
    const m = await page.evaluate(() => {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
      const script = performance.getEntriesByType("resource").filter((r) => r.initiatorType === "script" && r.name.includes("/_next/static/chunks/"));
      const prima = script.filter((r) => r.startTime < fcp).length;
      return { fcp: Math.round(fcp), script: script.length, prima, primoScript: Math.round(Math.min(...script.map((r) => r.startTime))), inPagina: document.querySelectorAll('head script[async][src^="/_next/static/chunks/"]').length, doppi: (() => { const s = [...document.querySelectorAll("script[src]")].map((x) => x.getAttribute("src")); return s.length - new Set(s).size; })(), tema: document.documentElement.dataset.theme };
    });
    const cls = await page.evaluate(() => new Promise((fine) => { let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) v += e.value; }).observe({ type: "layout-shift", buffered: true }); setTimeout(() => fine(Math.round(v * 1000) / 1000), 300); }));
    (m.prima === 0 ? ok : ko)(`script dei chunk partiti prima del primo disegno: ${m.prima} su ${m.script} (primo disegno ${m.fcp} ms, primo script ${m.primoScript} ms)`);
    (m.doppi === 0 ? ok : ko)(`script doppi in pagina: ${m.doppi} (${m.inPagina} tag async nell'head)`);
    (m.tema === "dark" ? ok : ko)(`tema al caricamento: ${m.tema}`);
    (cls < 0.05 ? ok : ko)(`CLS ${cls}`);
    if (mobile) {
      const menu = page.locator('header button[aria-haspopup="dialog"]').first();
      await menu.click({ timeout: 5000 }).catch(() => ko("menu: pulsante non cliccabile"));
      await page.locator("header dialog[open], dialog[open]").first().waitFor({ state: "visible", timeout: 5000 }).then(() => ok("menu da telefono: si apre"), () => ko("menu da telefono: non si apre"));
    }
    if (percorso === "/configuratore") {
      const stato = await page.locator(".p3d-stage").getAttribute("data-stage-state");
      ok(`configuratore: riquadro 3D in stato «${stato}»`);
      const img = await page.evaluate(() => { const i = document.querySelector(".p3d-stage img"); return i ? { src: i.currentSrc.slice(0, 40), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth } : null; });
      if (img) (img.ok ? ok : ko)(`immagine ferma: ${img.src}… (${img.w} px)`);
    }
    if (percorso === "/") {
      const img = await page.evaluate(() => { const i = document.querySelector(".hv-pezzo-img"); return { src: i.currentSrc.slice(0, 40), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth }; });
      (img.ok ? ok : ko)(`poster hero: ${img.src}… (${img.w} px)`);
    }
    (console_.length === 0 ? ok : ko)(`errori in console: ${console_.length}${console_.length ? " → " + console_.slice(0, 3).join(" | ").slice(0, 400) : ""}`);
    await ctx.close();
  }
}
await browser.close();
console.log(errori ? `\n${errori} problemi.` : "\nTutto a posto.");
process.exit(errori ? 1 : 0);
