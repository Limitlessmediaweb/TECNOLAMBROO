#!/usr/bin/env node
/**
 * Confronto PRIMA/DOPO nelle stesse condizioni: le due build girano insieme (porte diverse) e le misure
 * sono alternate, così un PC lento o occupato pesa allo stesso modo su entrambe. Solo telefono.
 * CPU=n imposta il rallentamento della CPU (standard 4; su un PC lento va ridotto in proporzione
 * all'indice del PC, come indica la documentazione di Lighthouse: 4 × indice / 2500).
 *   PRIMA=http://localhost:3470 DOPO=http://localhost:3472 CPU=1.5 node scripts/lighthouse-confronto.mjs [misure=3]
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";
const build = { prima: process.env.PRIMA ?? "http://localhost:3470", dopo: process.env.DOPO ?? "http://localhost:3472" };
const N = Number(process.argv[2] ?? 3);
const cpu = Number(process.env.CPU ?? 4);
const port = 9500 + Math.floor(Math.random() * 60);
const config = { extends: "lighthouse:default", settings: { throttling: { rttMs: 150, throughputKbps: 1638.4, requestLatencyMs: 562.5, downloadThroughputKbps: 1474.56, uploadThroughputKbps: 675, cpuSlowdownMultiplier: cpu } } };
const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
const dati = {};
try {
  for (let i = 0; i < N; i++) for (const pagina of ["/", "/configuratore"]) for (const [nome, base] of Object.entries(build)) {
    const r = await lighthouse(base + pagina, { port, output: [], logLevel: "error" }, config);
    const a = r.lhr.audits, c = r.lhr.categories;
    const m = { perf: Math.round(c.performance.score * 100), a11y: Math.round(c.accessibility.score * 100), bp: Math.round(c["best-practices"].score * 100), seo: Math.round(c.seo.score * 100), lcp: Math.round(a["largest-contentful-paint"].numericValue), fcp: Math.round(a["first-contentful-paint"].numericValue), tbt: Math.round(a["total-blocking-time"].numericValue), cls: Math.round(a["cumulative-layout-shift"].numericValue * 1000) / 1000, si: Math.round(a["speed-index"].numericValue), indice: Math.round(r.lhr.environment.benchmarkIndex) };
    (dati[`${pagina} ${nome}`] ??= []).push(m);
    console.log(`#${i + 1} ${pagina} ${nome}: perf ${m.perf} · LCP ${(m.lcp / 1000).toFixed(2)}s FCP ${(m.fcp / 1000).toFixed(2)}s TBT ${m.tbt}ms CLS ${m.cls} · a11y ${m.a11y} bp ${m.bp} seo ${m.seo} · indice ${m.indice}`);
  }
} finally { await browser.close(); }
const righe = Object.entries(dati).map(([k, v]) => ({ caso: k, ...Object.fromEntries(Object.keys(v[0]).map((c) => [c, mediana(v.map((x) => x[c]))])) }));
mkdirSync("lighthouse", { recursive: true });
writeFileSync("lighthouse/premium-confronto.json", JSON.stringify({ quando: new Date().toISOString(), cpu, build, mediane: righe, misure: dati }, null, 2));
console.log(`\nMediane (telefono, CPU ${cpu}×)\n| Caso | Perf | LCP | FCP | TBT | CLS | A11y | BP | SEO | Indice PC |\n|---|---|---|---|---|---|---|---|---|---|`);
for (const r of righe) console.log(`| ${r.caso} | ${r.perf} | ${(r.lcp / 1000).toFixed(2)} s | ${(r.fcp / 1000).toFixed(2)} s | ${r.tbt} ms | ${r.cls} | ${r.a11y} | ${r.bp} | ${r.seo} | ${r.indice} |`);
