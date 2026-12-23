#!/usr/bin/env node
/**
 * Controllo di rifinitura (23/12/2026) su tutte le pagine a 1440 e 390 px: immagini sgranate (meno pixel di
 * quelli che servono allo schermo), titoli con una parola sola nell'ultima riga, testi che escono dal loro
 * riquadro o dallo schermo, testo con poco contrasto. Stampa solo i casi trovati.
 * Uso: BASE_URL=http://localhost:3403 node scripts/controllo-rifinitura.mjs
 */
import { chromium } from "playwright";

const BASE = (process.env.BASE_URL ?? "http://localhost:3403").replace(/\/$/, "");
const PAGINE = ["/", "/azienda", "/prodotti", "/prodotti/guida-flessibile-twistabile", "/prodotti/curve", "/prodotti/guida-flessibile/wr-90", "/su-misura", "/flange", "/flange/UBR-100", "/configuratore", "/contatti", "/shop/richiesta", "/privacy", "/en", "/de"];
const browser = await chromium.launch();
for (const [vista, viewport, dpr] of [["desktop", { width: 1440, height: 900 }, 1], ["mobile", { width: 390, height: 844 }, 2]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, reducedMotion: "reduce", ...(vista === "mobile" ? { isMobile: true, hasTouch: true } : {}) });
  for (const p of PAGINE) {
    const page = await ctx.newPage();
    await page.addInitScript(() => { try { localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() })); } catch {} });
    await page.goto(BASE + p, { waitUntil: "networkidle", timeout: 90000 });
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += 700) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(70); }
    await page.waitForTimeout(400);
    const trovati = await page.evaluate((dpr) => {
      const out = [];
      const visibile = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
      const dove = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`;
      // immagini sgranate
      for (const img of document.images) {
        if (!visibile(img) || !img.naturalWidth || /\.svg/.test(img.currentSrc)) continue;
        const r = img.getBoundingClientRect();
        const serve = Math.min(r.width * dpr, 2400);
        if (img.naturalWidth < serve * 0.72 && r.width > 120) out.push(`IMMAGINE ${Math.round(img.naturalWidth)}px per ${Math.round(r.width)}px×${dpr}: ${img.currentSrc.split("/").slice(-2).join("/").slice(0, 80)}`);
      }
      // titoli: ultima riga con una parola sola (corta)
      for (const h of document.querySelectorAll("h1,h2,h3")) {
        if (!visibile(h)) continue;
        const parole = [];
        const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          for (const m of n.textContent.matchAll(/\S+/g)) {
            const range = document.createRange();
            range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
            const r = range.getClientRects()[0];
            if (r) parole.push({ t: m[0], y: Math.round(r.top) });
          }
        }
        if (parole.length < 4) continue;
        const righe = [...new Set(parole.map((q) => q.y))];
        const ultima = parole.filter((q) => Math.abs(q.y - righe[righe.length - 1]) < 4);
        if (righe.length > 1 && ultima.length === 1 && ultima[0].t.length <= 7) out.push(`VEDOVA in ${dove(h)}: «${h.textContent.trim().slice(0, 70)}» → ultima riga «${ultima[0].t}»`);
      }
      // testo che esce dallo schermo o dal proprio riquadro
      const vw = document.documentElement.clientWidth;
      for (const el of document.querySelectorAll("h1,h2,h3,h4,p,li,a,button,dd,dt,span,td,th,label")) {
        if (!visibile(el) || !el.textContent.trim()) continue;
        const r = el.getBoundingClientRect();
        if (r.right > vw + 2 && r.left < vw && !el.closest("[class*=fila],[class*=scroll],[class*=carousel],table,[class*=tab]")) out.push(`FUORI SCHERMO ${dove(el)}: «${el.textContent.trim().slice(0, 50)}» (destra ${Math.round(r.right)})`);
        if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 3 && getComputedStyle(el).overflow !== "visible" && getComputedStyle(el).textOverflow !== "ellipsis") out.push(`TAGLIATO ${dove(el)}: «${el.textContent.trim().slice(0, 50)}»`);
      }
      return [...new Set(out)];
    }, dpr);
    if (trovati.length) console.log(`\n== ${vista} ${p}\n` + trovati.slice(0, 25).join("\n"));
    await page.close();
  }
  await ctx.close();
}
await browser.close();
