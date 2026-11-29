#!/usr/bin/env node
/**
 * Controllo dello scorrimento da telefono: iPhone 13 emulato in WebKit (il motore di Safari).
 * Per ogni pagina scorre giù e su 3 volte a passi da 280 px e registra:
 *  - salti: la posizione dopo un passo non è quella che abbiamo chiesto (qualcosa nella pagina
 *    l'ha spostata: scrollTo del codice, refresh di ScrollTrigger, altezza cambiata sopra);
 *  - scrollTo/scrollIntoView chiamati dal codice del sito durante lo scorrimento;
 *  - variazioni dell'altezza della pagina mentre si scorre;
 *  - layout shift (CLS) con il loro valore.
 * A metà di ogni giro la barra degli indirizzi "si chiude" (viewport 844 → 760 px) come su iPhone.
 * Uso: BASE=http://localhost:3301 node scripts/scroll-check.mjs [etichetta]
 * Output: test-output/scroll-check-<etichetta>.json
 */
import { webkit, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE ?? "http://localhost:3301").replace(/\/$/, "");
const LABEL = process.argv[2] ?? "run";
const PAGES = (process.env.PAGES ?? "/,/prodotti,/prodotti/guida-flessibile-twistabile,/prodotti/guida-flessibile/wr-90,/configuratore,/su-misura,/azienda,/contatti,/shop/richiesta,/privacy").split(",");
const STEP = 280;
const GAP = 45;
const ROUNDS = 3;

const browser = await webkit.launch(process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {});
const report = [];
for (const path of PAGES) {
  const ctx = await browser.newContext({ ...devices["iPhone 13"], bypassCSP: true });
  // In locale (http) "upgrade-insecure-requests" della CSP manda WebKit su https e i file JS non arrivano:
  // per il test il documento arriva senza CSP. Online (https) il problema non esiste.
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
    const log = (window.__sc = { calls: [], shifts: [], heights: [] });
    const own = (window.__scOwn = window.scrollTo.bind(window));
    void own;
    const wrap = (obj, name, label) => {
      const orig = obj[name];
      obj[name] = function (...args) {
        if (!window.__scSelf) log.calls.push({ t: Math.round(performance.now()), what: label, y: Math.round(window.scrollY), stack: (new Error().stack ?? "").split("\n").slice(1, 4).join(" | ").slice(0, 300) });
        return orig.apply(this, args);
      };
    };
    wrap(window, "scrollTo", "window.scrollTo");
    wrap(window, "scroll", "window.scroll");
    wrap(window, "scrollBy", "window.scrollBy");
    wrap(Element.prototype, "scrollIntoView", "scrollIntoView");
    try {
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput && e.value > 0.0005) log.shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), y: Math.round(window.scrollY) });
      }).observe({ type: "layout-shift", buffered: true });
    } catch {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(2500);

  // Viewport con la barra degli indirizzi aperta (760) e chiusa (844): su iPhone cambia mentre si scorre.
  const OPEN = { width: 390, height: 760 };
  const CLOSED = { width: 390, height: 844 };
  await page.setViewportSize(OPEN);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__scState = { jumps: [], heights: [], lastH: document.documentElement.scrollHeight, t0: performance.now() };
  });
  const pass = (args) =>
    page.evaluate(
      async ({ dir, round, steps, STEP, GAP }) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const st = window.__scState;
        const set = (y) => {
          window.__scSelf = true;
          window.__scOwn({ top: y, behavior: "instant" });
          window.__scSelf = false;
        };
        let want = Math.round(window.scrollY);
        for (let i = 0; i < steps; i++) {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          const next = dir === "down" ? Math.min(max, want + STEP) : Math.max(0, want - STEP);
          if (next === want) return true;
          set(next);
          want = Math.round(window.scrollY);
          await sleep(GAP);
          const h = document.documentElement.scrollHeight;
          if (Math.abs(h - st.lastH) > 2) st.heights.push({ round, dir, y: Math.round(window.scrollY), from: st.lastH, to: h });
          st.lastH = h;
          const now = Math.round(window.scrollY);
          const maxNow = h - window.innerHeight;
          if (Math.abs(now - want) > 3 && !(want > maxNow && Math.abs(now - maxNow) <= 3)) {
            st.jumps.push({ round, dir, at: want, to: now, delta: now - want, t: Math.round(performance.now() - st.t0) });
          }
          want = now;
        }
        return false;
      },
      { ...args, STEP, GAP },
    );
  for (let round = 1; round <= ROUNDS; round++) {
    for (const dir of ["down", "up"]) {
      await pass({ dir, round, steps: 5 });
      // scorrendo giù la barra si chiude, tornando su si riapre
      await page.setViewportSize(dir === "down" ? CLOSED : OPEN);
      await pass({ dir, round, steps: 600 });
      const before = await page.evaluate(() => Math.round(window.scrollY));
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => Math.round(window.scrollY));
      if (Math.abs(after - before) > 3) await page.evaluate((j) => window.__scState.jumps.push(j), { round, dir, at: before, to: after, delta: after - before, settle: true });
    }
  }
  const result = await page.evaluate(() => {
    const st = window.__scState;
    return { mode: document.querySelector(".sj")?.dataset.mode ?? null, ready: document.querySelector(".sj")?.dataset.ready ?? null, pins: document.querySelectorAll(".pin-spacer").length, jumps: st.jumps, heights: st.heights, calls: window.__sc.calls, shifts: window.__sc.shifts, height: document.documentElement.scrollHeight, cls: +window.__sc.shifts.reduce((s, e) => s + e.v, 0).toFixed(4) };
  });
  const entry = { path, ...result, errors };
  report.push(entry);
  console.log(
    `${path.padEnd(42)} altezza ${String(result.height).padStart(6)}  salti ${String(result.jumps.length).padStart(3)}  scrollTo del sito ${String(result.calls.length).padStart(3)}  cambi altezza ${String(result.heights.length).padStart(3)}  CLS ${result.cls}  modo ${result.mode} pronto ${result.ready} pin ${result.pins} errori ${errors.length}`,
  );
  for (const j of result.jumps.slice(0, 6)) console.log(`   salto giro ${j.round} ${j.dir}: a ${j.at} → ${j.to} (${j.delta > 0 ? "+" : ""}${j.delta})${j.settle ? " a riposo" : ""}`);
  for (const c of result.calls.slice(0, 3)) console.log(`   ${c.what} @${c.y}: ${c.stack.slice(0, 160)}`);
  await ctx.close();
}
await browser.close();
mkdirSync("test-output", { recursive: true });
writeFileSync(`test-output/scroll-check-${LABEL}.json`, JSON.stringify(report, null, 2));
const tot = report.reduce((s, r) => s + r.jumps.length, 0);
console.log(`\nTotale salti: ${tot} su ${report.length} pagine`);
