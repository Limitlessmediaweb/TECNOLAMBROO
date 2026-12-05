#!/usr/bin/env node
/**
 * Cosa succede PRIMA del disegno più grande (LCP)? È ciò che il simulatore di Lighthouse conta come
 * «bloccante»: ogni script la cui esecuzione parte prima dell'LCP e ogni file finito di scaricare prima
 * dell'LCP entrano nel calcolo (rete 4G lenta + CPU 4×). Più è corta questa lista, più basso è l'LCP simulato.
 * Misura che NON dipende (quasi) dalla velocità del PC: conta l'ordine degli eventi, non i tempi.
 *
 *   BASE=http://localhost:3481 [RITARDO=40] [GIRI=5] node scripts/primo-fotogramma.mjs /percorso
 *
 * RITARDO (ms) aggiunge a ogni risposta la latenza di una rete vera (su localhost i file arrivano in 1 ms,
 * sull'anteprima Vercel in 30–60 ms: senza ritardo la gara fra primo disegno e script è falsata).
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3481").replace(/\/$/, "");
const percorso = process.argv[2] ?? "/";
const ritardo = Number(process.env.RITARDO ?? 0);
const GIRI = Number(process.env.GIRI ?? 5);
const dettagli = process.env.DETTAGLI === "1";
const file = (process.env.TEMP ?? ".") + `/traccia-primo-${process.pid}.json`;
const giri = [];
const browser = await chromium.launch();
for (let i = 0; i < GIRI; i++) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("about:blank");
  if (ritardo) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: ritardo, downloadThroughput: -1, uploadThroughput: -1 });
  }
  await browser.startTracing(page, { path: file, categories: ["devtools.timeline", "loading", "blink.user_timing"] });
  await page.goto(BASE + percorso, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await browser.stopTracing();
  await ctx.close();
  const ev = JSON.parse(readFileSync(file, "utf8")).traceEvents;
  const nav = ev.filter((e) => e.name === "navigationStart" && e.args?.data?.documentLoaderURL?.startsWith(BASE)).pop();
  const t0 = nav.ts;
  const ms = (e) => Math.round((e.ts - t0) / 1000);
  const fcp = ev.find((e) => e.name === "firstContentfulPaint" && e.ts > t0);
  const candidati = ev.filter((e) => e.name === "largestContentfulPaint::Candidate" && e.ts > t0);
  const lcp = candidati[candidati.length - 1];
  const mio = (e) => e.pid === nav.pid && e.tid === nav.tid && e.ts > t0;
  const script = ev.filter((e) => e.name === "EvaluateScript" && mio(e) && e.args?.data?.url?.startsWith("http")).sort((a, b) => a.ts - b.ts);
  const prima = script.filter((e) => e.ts < lcp.ts);
  const richieste = new Map();
  for (const e of ev) {
    if (e.name === "ResourceSendRequest" && e.ts > t0) richieste.set(e.args.data.requestId, { url: e.args.data.url.replace(BASE, ""), inizio: ms(e) });
    if (e.name === "ResourceFinish" && richieste.has(e.args.data.requestId)) Object.assign(richieste.get(e.args.data.requestId), { fine: ms(e), kb: Math.round(e.args.data.encodedDataLength / 102.4) / 10 });
  }
  const finiti = [...richieste.values()].filter((r) => r.fine !== undefined && r.fine <= ms(lcp));
  // tempo di CPU (tdur): non conta le attese quando il PC è occupato da altro, a differenza della durata «a orologio»
  const somma = (n, fino) => Math.round(ev.filter((e) => e.name === n && mio(e) && e.ts < fino).reduce((s, e) => s + (e.tdur ?? e.dur ?? 0), 0) / 100) / 10;
  giri.push({
    fcp: ms(fcp),
    lcp: ms(lcp),
    lcpCandidati: candidati.length,
    scriptPrima: prima.length,
    scriptTotali: script.length,
    kbPrima: Math.round(finiti.reduce((s, r) => s + r.kb, 0)),
    filePrima: finiti.length,
    stilePrimaFcp: somma("UpdateLayoutTree", fcp.ts),
    layoutPrimaFcp: somma("Layout", fcp.ts),
    parsePrimaFcp: somma("ParseHTML", fcp.ts),
    _finiti: finiti,
    _prima: prima.map((e) => `${ms(e)} ${e.args.data.url.replace(BASE, "").slice(-40)}`),
    _lcp: lcp.args?.data,
  });
}
await browser.close();
giri.sort((a, b) => a.scriptPrima - b.scriptPrima || a.kbPrima - b.kbPrima);
console.log(`${BASE}${percorso} · ritardo di rete ${ritardo} ms · ${GIRI} giri (ordinati per script partiti prima dell'LCP)`);
for (const g of giri) console.log(`FCP ${String(g.fcp).padStart(5)}  LCP ${String(g.lcp).padStart(5)} (${g.lcpCandidati} cand.)  script prima dell'LCP ${String(g.scriptPrima).padStart(2)}/${g.scriptTotali}  file finiti prima ${String(g.filePrima).padStart(2)} = ${String(g.kbPrima).padStart(4)} KB  · CPU prima dell'FCP: parse ${g.parsePrimaFcp} stile ${g.stilePrimaFcp} layout ${g.layoutPrimaFcp} ms`);
const minimo = (k) => Math.min(...giri.map((g) => g[k]));
console.log(`minimi prima dell'FCP: parse ${minimo("parsePrimaFcp")} · stile ${minimo("stilePrimaFcp")} · layout ${minimo("layoutPrimaFcp")} ms`);
const med = giri[Math.floor(giri.length / 2)];
console.log("giro mediano, file finiti prima dell'LCP:", med._finiti.map((r) => `${r.url.slice(-34)} ${r.kb}KB@${r.fine}`).join(" · "));
if (dettagli) console.log("script partiti prima:", med._prima.join(" · "), "\nLCP:", JSON.stringify(med._lcp));
