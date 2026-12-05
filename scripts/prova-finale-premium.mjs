#!/usr/bin/env node
/**
 * Prova finale del ramo tecno-premium-05-12 a 375, 768 e 1440 px (sito avviato, BASE=http://localhost:3472):
 *  - home: tema scuro al primo accesso, logo su targhetta, i due pulsanti dell'hero sopra la piega,
 *    niente scroll orizzontale, banner cookie che non copre titolo e pulsanti, nessun errore in console;
 *  - azienda: sede operativa e sede legale distinte;
 *  - contatti: modulo preventivo compilato e inviato fino alla pagina di conferma
 *    (l'invio a /api/quote è intercettato: non parte nessuna email).
 * Le schermate per il report vanno in REPORT-05-12/.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3472").replace(/\/$/, "");
const OUT = join(process.cwd(), "REPORT-05-12");
mkdirSync(OUT, { recursive: true });
let falliti = 0;
const check = (ok, msg) => { if (ok) console.log("  ✓", msg); else { falliti++; console.error("  ✗", msg); } };
const sopra = (a, b) => !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

const browser = await chromium.launch();
for (const [w, h] of [[375, 812], [768, 1024], [1440, 900]]) {
  console.log(`\n${w}×${h}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 800 ? 2 : 1, isMobile: w < 800, hasTouch: w < 800, colorScheme: "light" });
  const page = await ctx.newPage();
  const errori = [];
  page.on("pageerror", (e) => errori.push(e.message));
  page.on("console", (m) => m.type() === "error" && errori.push(m.text()));

  // ---- home, primo accesso (sistema in chiaro: il sito deve partire comunque scuro)
  await page.goto(BASE + "/", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark", "tema scuro al primo accesso anche con il sistema in chiaro");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nessuno scroll orizzontale in home");
  const logo = await page.locator("header .logo-targa img").first().boundingBox();
  check(!!logo && logo.x < w / 2 && logo.y < 90, "logo sulla targhetta in alto a sinistra");
  const h1 = await page.locator("#hv-title").boundingBox();
  const pulsanti = await page.locator(".hv-hero .hv-btn").evaluateAll((els) => els.slice(0, 2).map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, testo: e.textContent.trim() }; }));
  check(pulsanti.length === 2 && pulsanti.every((p) => p.y + p.height <= h), `i due pulsanti dell'hero sopra la piega (${pulsanti.map((p) => `«${p.testo}» fino a ${Math.round(p.y + p.height)}px`).join(", ")} su ${h}px)`);
  const banner = await page.locator("[data-consent-banner]").boundingBox();
  check(!!banner, "banner cookie visibile al primo accesso");
  if (banner) {
    check(!sopra(banner, h1) && pulsanti.every((p) => !sopra(banner, p)), `il banner cookie (alto ${Math.round(banner.height)}px) non copre titolo e pulsanti`);
    if (w === 375) await page.screenshot({ path: join(OUT, "banner-cookie-telefono.png") });
    await page.locator("[data-consent-reject]").click();
    await page.waitForTimeout(400);
    check((await page.locator("[data-consent-banner]").count()) === 0 || !(await page.locator("[data-consent-banner]").isVisible()), "«Rifiuta» chiude il banner");
    check(await page.evaluate(() => JSON.parse(localStorage.getItem("tl-consent") ?? "{}").stats === false), "scelta salvata (statistiche rifiutate)");
  }
  await page.waitForTimeout(600);
  if (w !== 768) await page.screenshot({ path: join(OUT, w === 375 ? "hero-scura-telefono.png" : "hero-scura-desktop.png") });

  // ---- sedi
  await page.goto(BASE + "/azienda#sedi", { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const sedi = await page.locator("#sedi").innerText();
  check(/Spinedi/.test(sedi) && /Betulle/.test(sedi), "sede operativa (Via degli Spinedi) e sede legale (Via Privata delle Betulle) entrambe presenti");
  check(/sede legale/i.test(sedi), "la sede legale ha la sua etichetta");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nessuno scroll orizzontale in azienda");
  await page.locator("#sedi").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  if (w !== 768) await page.locator("#sedi").screenshot({ path: join(OUT, w === 375 ? "sedi-telefono.png" : "sedi-desktop.png") });

  // ---- modulo preventivo fino alla conferma (invio intercettato: nessuna email)
  let inviato = null;
  await page.route("**/api/quote", async (route) => {
    inviato = route.request().postData() ?? "";
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, number: "TEST-0512" }) });
  });
  await page.goto(BASE + "/contatti", { waitUntil: "load" });
  const form = page.locator("#preventivo form").first();
  await form.scrollIntoViewIfNeeded();
  await form.locator('input[name="name"]').fill("Prova Automatica");
  await form.locator('input[name="email"]').fill("prova@example.com");
  await form.locator('[name="message"]').fill("Twistabile WR-90, 600 mm, flange UBR100. Prova automatica del 05/12: non è una richiesta vera.");
  await form.locator('input[type="checkbox"]').first().check();
  await page.waitForTimeout(3500); // l'anti-spam scarta gli invii in meno di 3 secondi
  await form.locator('button[type="submit"]').first().click();
  await page.waitForURL(/inviata|sent|enviada|gesendet/, { timeout: 20000 }).catch(() => {});
  check(inviato !== null, "il modulo ha chiamato /api/quote (intercettata)");
  check(/richiesta\/inviata/.test(page.url()), `pagina di conferma raggiunta (${page.url().replace(BASE, "")})`);
  await page.waitForTimeout(800);
  if (w === 1440) await page.screenshot({ path: join(OUT, "preventivo-conferma-desktop.png") });
  await page.unroute("**/api/quote");

  const veri = errori.filter((e) => !/favicon|plausible|vercel-scripts|_vercel/.test(e));
  check(veri.length === 0, `nessun errore in console${veri.length ? ": " + veri.slice(0, 3).join(" | ") : ""}`);
  await ctx.close();
}
await browser.close();
console.log(falliti ? `\n${falliti} controlli falliti` : "\nTutto a posto");
process.exit(falliti ? 1 : 0);
