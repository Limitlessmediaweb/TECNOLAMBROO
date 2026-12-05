#!/usr/bin/env node
/**
 * Il banner dei cookie NON deve coprire titolo, testo e i due pulsanti dell'hero, né il logo dell'header.
 * Apre la home senza scelta salvata (banner aperto) a più misure di schermo, controlla le sovrapposizioni,
 * prova che i due pulsanti si possano davvero toccare e salva le schermate.
 *
 *   BASE=http://localhost:3481 [NOME=dopo] node scripts/banner-hero.mjs [percorso=/]
 *
 * Uscita: test-output/perf-05-12/banner-<nome>-<larghezza>x<altezza>.png · exit 1 se qualcosa è coperto.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3481").replace(/\/$/, "");
const NOME = process.env.NOME ?? "dopo";
const percorso = process.argv[2] ?? "/";
const SCHERMI = [
  [375, 667, true],
  [390, 844, true],
  [360, 640, true],
  [412, 823, true],
  [768, 1024, true],
  [1280, 720, false],
  [1440, 900, false],
];
const DIR = "test-output/perf-05-12";
mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch();
let errori = 0;
for (const [w, h, touch] of SCHERMI) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: touch ? 2 : 1, isMobile: touch && w < 700, hasTouch: touch, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(BASE + percorso, { waitUntil: "load" });
  await page.waitForTimeout(900);
  const r = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), b: Math.round(b.bottom), r: Math.round(b.right) };
    };
    const banner = document.querySelector("[data-consent-banner]");
    const visibile = banner && getComputedStyle(banner).display !== "none";
    const pezzi = {
      logo: document.querySelector("header .logo-targa"),
      titolo: document.querySelector(".hv-h1") ?? document.querySelector("main h1"),
      testo: document.querySelector(".hv-hero-text"),
      ...Object.fromEntries([...document.querySelectorAll(".hv-hero-cta a, .hv-hero-cta button")].slice(0, 2).map((el, i) => [`pulsante${i + 1}`, el])),
    };
    const bb = box(banner);
    const out = { banner: visibile ? bb : null, vh: innerHeight, vw: innerWidth, scrollW: document.documentElement.scrollWidth, pezzi: {} };
    for (const [k, el] of Object.entries(pezzi)) {
      const b = box(el);
      if (!b) continue;
      const coperto = visibile && b.b > bb.y && b.y < bb.b && b.r > bb.x && b.x < bb.r ? Math.min(b.b, bb.b) - Math.max(b.y, bb.y) : 0;
      // il centro dell'elemento si può toccare? (l'elemento in cima in quel punto è lui o un suo figlio)
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const top = cy < innerHeight ? document.elementFromPoint(cx, cy) : null;
      out.pezzi[k] = { ...b, sopraLaPiega: b.b <= innerHeight, coperto, toccabile: top ? el.contains(top) || top.contains(el) : false };
    }
    return out;
  });
  const riga = Object.entries(r.pezzi).map(([k, v]) => `${k} y${v.y}–${v.b}${v.coperto ? ` COPERTO ${v.coperto}px` : ""}${k.startsWith("pulsante") && !v.toccabile ? " NON TOCCABILE" : ""}${v.sopraLaPiega ? "" : " (sotto la piega)"}`);
  const male = Object.entries(r.pezzi).filter(([k, v]) => v.coperto > 0 || (k.startsWith("pulsante") && v.sopraLaPiega && !v.toccabile));
  if (male.length || r.scrollW > r.vw) errori++;
  console.log(`${w}×${h}  banner ${r.banner ? `y${r.banner.y}–${r.banner.b} (${r.banner.w}×${r.banner.h}, da x${r.banner.x})` : "chiuso"}  logo ${r.pezzi.logo ? `${r.pezzi.logo.w}×${r.pezzi.logo.h}` : "?"}${r.scrollW > r.vw ? `  SCORRE IN ORIZZONTALE ${r.scrollW}` : ""}\n        ${riga.join(" · ")}${male.length ? "\n        ✗ " + male.map(([k]) => k).join(", ") : "  ✓"}`);
  await page.screenshot({ path: `${DIR}/banner-${NOME}-${w}x${h}.png` });
  await ctx.close();
}
await browser.close();
if (errori) {
  console.error(`\n${errori} misure con elementi dell'hero coperti dal banner`);
  process.exit(1);
}
console.log("\nBanner: non copre titolo, testo, pulsanti né logo in nessuna misura provata.");
