#!/usr/bin/env node
/**
 * Prova nel browser dei due siti (PC: it.localhost / com.localhost; anteprima: ?dominio=it / ?dominio=com).
 * Cambio lingua dentro e fuori dal dominio, lista «La tua richiesta» che segue il cliente, banner della lingua,
 * console senza errori, niente scorrimento orizzontale; schermate a 1440 e 390 px.
 * Uso: PORTA=3480 node scripts/prova-domini-browser.mjs
 *      ANTEPRIMA=https://xxx.vercel.app node scripts/prova-domini-browser.mjs
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const PORTA = process.env.PORTA ?? "3480";
const ANT = process.env.ANTEPRIMA?.replace(/\/$/, "");
const base = (s) => ANT ?? `http://${s}.localhost:${PORTA}`;
const apri = (s, p) => `${base(s)}${p}${ANT ? `${p.includes("?") ? "&" : "?"}dominio=${s}` : ""}`;
const OUT = join(process.cwd(), "screenshots", ANT ? "24-12-domini-anteprima" : "24-12-domini");
mkdirSync(OUT, { recursive: true });
let ko = 0;
const check = (ok, msg) => { if (!ok) ko++; console.log(ok ? "  ✓" : "  ✗", msg); };
const PEZZO = [{ id: "prova-1", kind: "configured", code: "CURVA-H · WR-90 · 90°", detail: "Curva piano H · WR-90", qty: 2, notes: "" }];
const PAGINE = [
  ["it", "/", "it"], ["it", "/prodotti", "it"], ["it", "/prodotti/guida-flessibile/wr-90", "it"], ["it", "/azienda", "it"], ["it", "/configuratore", "it"],
  ["com", "/", "en"], ["com", "/products", "en"], ["com", "/products/flexible-waveguide/wr-90", "en"], ["com", "/es", "es"], ["com", "/zh/products", "zh-Hans"], ["com", "/de/unternehmen", "de"], ["com", "/configurator", "en"],
];
// scheda video vera: con il 3D disegnato via software la home blocca il browser di prova per decine di secondi
const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const prova = async (vp) => {
  const nuovo = async (locale = "it-IT") => {
    const ctx = await browser.newContext({ viewport: { width: vp, height: vp === 390 ? 844 : 900 }, isMobile: vp === 390, hasTouch: vp === 390, locale });
    const page = await ctx.newPage();
    const err = [];
    page.on("console", (m) => { if (m.type() === "error" && !/_vercel\/(insights|speed)|vercel\.live/.test(m.text() + m.location().url)) err.push(m.text().slice(0, 200)); });
    page.on("pageerror", (e) => err.push(String(e).slice(0, 200)));
    return { ctx, page, err };
  };
  const { ctx, page, err } = await nuovo();
  for (const [s, p, l] of PAGINE) {
    err.length = 0;
    const r = await page.goto(apri(s, p), { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(700);
    const i = await page.evaluate(() => ({ lang: document.documentElement.lang, largo: document.documentElement.scrollWidth - innerWidth }));
    check(r.status() === 200 && i.lang === l && new URL(page.url()).pathname === p && i.largo <= 0 && !err.length, `${vp} ${s} ${p} (${i.lang})${err.length ? ` ${err[0]}` : ""}${i.largo > 0 ? ` largo +${i.largo}` : ""}`);
    await page.screenshot({ path: join(OUT, `${vp}-${s}${p.replace(/\//g, "_")}.png`) });
  }
  for (const [s, p, l] of [["it", "/non-esiste", "it"], ["com", "/non-esiste", "en"], ["com", "/de/non-esiste", "de"]]) {
    const r = await page.goto(apri(s, p), { waitUntil: "load" });
    await page.waitForSelector("h1");
    check(r.status() === 404 && (await page.evaluate(() => document.documentElement.lang)) === l, `${vp} 404 in ${l}`);
  }
  // cambio lingua: stessa pagina, dominio giusto, la lista segue
  await page.goto(apri("it", "/prodotti"), { waitUntil: "load" });
  await page.evaluate((x) => { localStorage.setItem("tl-request-v1", JSON.stringify(x)); }, PEZZO);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(1200);
  const vai = async (hl, atteso) => {
    // il selettore visibile: menu a tendina su PC, menu mobile su telefono
    if (vp === 1440) { await page.locator("header details summary").first().click(); await page.locator(`header details a[hreflang="${hl}"]`).first().click(); }
    else await page.evaluate((x) => [...document.querySelectorAll(`a[hreflang="${x}"]`)].at(-1).click(), hl);
    await page.waitForURL((u) => u.pathname === atteso && !u.search.includes("dominio") && !u.hash, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1200);
    const lista = await page.evaluate(() => JSON.parse(localStorage.getItem("tl-request-v1") ?? "[]").map((x) => `${x.code}×${x.qty}`).join());
    const u = new URL(page.url());
    check(u.pathname === atteso && !u.hash, `${vp} selettore ${hl} → ${u.host}${u.pathname}${u.hash.slice(0, 20)}`);
    check(lista === "CURVA-H · WR-90 · 90°×2", `${vp} la lista segue (${lista})`);
    return u;
  };
  const a = await vai("en", "/products");
  if (!ANT) check(a.hostname === "com.localhost", `${vp} inglese sul .com`);
  await vai("de", "/de/produkte");
  const b = await vai("it", "/prodotti");
  if (!ANT) check(b.hostname === "it.localhost", `${vp} italiano sul .it`);
  await ctx.close();
  // un link costruito da altri non riempie la lista
  const altro = await nuovo();
  await altro.page.goto(`${apri("com", "/products")}#tl-richiesta=${encodeURIComponent(JSON.stringify(PEZZO))}`, { waitUntil: "load" });
  await altro.page.waitForTimeout(1200);
  check((await altro.page.evaluate(() => localStorage.getItem("tl-request-v1"))) === null, `${vp} lista da un link estraneo rifiutata`);
  await altro.ctx.close();
  // banner della lingua: browser tedesco sul .it
  const de = await nuovo("de-DE");
  await de.page.goto(apri("it", "/prodotti/curve"), { waitUntil: "load" });
  await de.page.locator("[data-language-banner] a").click({ timeout: 8000 });
  await de.page.waitForURL((u) => u.pathname === "/de/produkte/boegen", { timeout: 15000 }).catch(() => {});
  check(new URL(de.page.url()).pathname === "/de/produkte/boegen", `${vp} banner tedesco → ${de.page.url()}`);
  await de.ctx.close();
};
try { await Promise.all((process.env.VP ? [Number(process.env.VP)] : [1440, 390]).map(prova)); } finally { await browser.close(); }
console.log(ko ? `✗ ${ko} problemi` : "✓ tutto a posto");
process.exit(ko ? 1 : 0);
