#!/usr/bin/env node
/**
 * Testi da telefono a 360, 390 e 430 px (WebKit, il motore di Safari su iPhone).
 * Per ogni pagina e larghezza segnala:
 *  - pagina più larga dello schermo (scroll orizzontale);
 *  - testo che sfora il suo riquadro o esce dallo schermo;
 *  - testo a meno di 16 px dal bordo dello schermo;
 *  - titoli senza text-wrap: balance, interlinea dei paragrafi sotto 1,35.
 * Con SHOTS=1 salva anche lo screenshot a pagina intera a 390 px in screenshots/mobile-<etichetta>/.
 * Uso: BASE=http://localhost:3301 SHOTS=1 node scripts/text-check.mjs prima
 */
import { webkit, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE ?? "http://localhost:3301").replace(/\/$/, "");
const LABEL = process.argv[2] ?? "run";
const SHOTS = process.env.SHOTS === "1";
const WIDTHS = [360, 390, 430];
const PAGES = (process.env.PAGES ?? "/it,/it/prodotti,/it/prodotti/guida-flessibile-twistabile,/it/prodotti/guida-flessibile/wr-90,/it/configuratore,/it/su-misura,/it/azienda,/it/contatti,/it/shop/richiesta,/it/privacy,/en,/de").split(",");
const shotDir = `screenshots/mobile-${LABEL}`;
if (SHOTS) mkdirSync(shotDir, { recursive: true });

const browser = await webkit.launch(process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
const report = [];
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 2, viewport: { width: w, height: 800 }, screen: { width: w, height: 800 } });
  // in locale (http) la CSP con upgrade-insecure-requests bloccherebbe i file JS in WebKit
  await ctx.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") return route.continue();
    const res = await route.fetch();
    const headers = { ...res.headers() };
    delete headers["content-security-policy"];
    delete headers["content-security-policy-report-only"];
    return route.fulfill({ response: res, headers });
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tl-intro-seen", "1");
      localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
    } catch {}
  });
  for (const path of PAGES) {
    const page = await ctx.newPage();
    await page.goto(BASE + path, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    // scorre tutta la pagina per far partire le animazioni di comparsa, poi torna su
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 900));
    });
    const res = await page.evaluate(() => {
      const W = window.innerWidth;
      const out = { pageWidth: document.documentElement.scrollWidth, overflow: [], edge: [], heads: [], leading: [] };
      const desc = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""} «${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 50)}»`;
      const visible = (el) => {
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
      };
      // dentro una fila che scorre in orizzontale (caroselli, tabelle) i bordi non contano
      const inScroller = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && p.scrollWidth > p.clientWidth + 1) return true;
          if (cs.position === "fixed") return true;
        }
        return false;
      };
      const isSr = (el) => el.closest(".sr-only, [aria-hidden='true'], dialog:not([open]), .intro-overlay");
      const texts = document.querySelectorAll("h1,h2,h3,h4,p,li,dt,dd,a,button,label,th,td,figcaption,blockquote,summary");
      for (const el of texts) {
        if (isSr(el) || !visible(el) || !(el.textContent ?? "").trim()) continue;
        const r = el.getBoundingClientRect();
        if (inScroller(el)) continue;
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === "visible" && el.clientWidth > 0) out.overflow.push(`${desc(el)} sfora di ${el.scrollWidth - el.clientWidth}px`);
        else if (r.right > W + 0.5 || r.left < -0.5) out.overflow.push(`${desc(el)} esce dallo schermo (${Math.round(r.left)}–${Math.round(r.right)})`);
        // margine: solo il testo vero (range dei nodi di testo), non i riquadri
        // solo i nodi di testo visibili (non quelli dentro .sr-only, che hanno posizioni fittizie)
        const tr = { left: Infinity, right: -Infinity, width: 0 };
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent.trim() || n.parentElement?.closest(".sr-only")) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const rr of range.getClientRects()) {
            if (rr.width < 1) continue;
            tr.left = Math.min(tr.left, rr.left);
            tr.right = Math.max(tr.right, rr.right);
            tr.width = tr.right - tr.left;
          }
        }
        if (tr.width > 0 && (tr.left < 15.5 || tr.right > W - 15.5) && !el.closest("header, footer nav, [data-full-bleed]")) out.edge.push(`${desc(el)} a ${Math.round(Math.min(tr.left, W - tr.right))}px dal bordo`);
      }
      for (const h of document.querySelectorAll("h1,h2,h3")) {
        if (isSr(h) || !visible(h)) continue;
        const cs = getComputedStyle(h);
        const wrap = cs.textWrap || cs.textWrapStyle || cs.getPropertyValue("text-wrap");
        if (!/balance|pretty/.test(wrap)) out.heads.push(`${desc(h)} text-wrap: ${wrap || "?"}`);
        const lh = parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
        if (lh < 0.88) out.leading.push(`${desc(h)} interlinea ${lh.toFixed(2)}`);
      }
      for (const p of document.querySelectorAll("main p, main li")) {
        if (isSr(p) || !visible(p)) continue;
        const cs = getComputedStyle(p);
        const lh = parseFloat(cs.lineHeight) / parseFloat(cs.fontSize);
        if (p.getBoundingClientRect().height > parseFloat(cs.lineHeight) * 1.5 && lh < 1.35) out.leading.push(`${desc(p)} interlinea ${lh.toFixed(2)}`);
      }
      return out;
    });
    const uniq = (a) => [...new Set(a)];
    const entry = { w, path, pageWidth: res.pageWidth, overflow: uniq(res.overflow), edge: uniq(res.edge), heads: uniq(res.heads), leading: uniq(res.leading) };
    report.push(entry);
    console.log(
      `${String(w)} ${path.padEnd(42)} largh ${entry.pageWidth > w ? "SFORA " + entry.pageWidth : "ok"}  sfora ${entry.overflow.length}  bordo<16 ${entry.edge.length}  titoli senza balance ${entry.heads.length}  interlinea ${entry.leading.length}`,
    );
    if (SHOTS && w === 390) {
      // al massimo 16 000 px di altezza (limite delle immagini di WebKit a 2×)
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.screenshot({ path: `${shotDir}/${path.replace(/^\//, "").replace(/\//g, "_") || "home"}.png`, fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, 16000) } });
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
mkdirSync("test-output", { recursive: true });
writeFileSync(`test-output/text-check-${LABEL}.json`, JSON.stringify(report, null, 2));
const tot = (k) => report.reduce((s, r) => s + r[k].length, 0);
console.log(`\nTotale: sfora ${tot("overflow")}, bordo<16 ${tot("edge")}, titoli senza balance ${tot("heads")}, interlinea ${tot("leading")}, pagine più larghe dello schermo ${report.filter((r) => r.pageWidth > r.w).length}`);
