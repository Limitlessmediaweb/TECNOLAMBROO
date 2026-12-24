#!/usr/bin/env node
/**
 * Lighthouse mobile prima/dopo i due domini: home e una pagina prodotto per dominio, giri alternati, mediana.
 * In sequenza e a PC scarico: due misure insieme si falserebbero a vicenda.
 *   PRIMA=http://localhost:3490 PORTA=3480 node scripts/lighthouse-domini.mjs [giri=3]
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";

const PRIMA = process.env.PRIMA ?? "http://localhost:3490";
const dopo = (s) => `http://${s}.localhost:${process.env.PORTA ?? 3480}`;
const N = Number(process.argv[2] ?? 3);
const CASI = [
  ["tecnolambro.it · home", `${PRIMA}/`, `${dopo("it")}/`],
  ["tecnolambro.it · WR-90", `${PRIMA}/prodotti/guida-flessibile/wr-90`, `${dopo("it")}/prodotti/guida-flessibile/wr-90`],
  ["tecnolambro.com · home", `${PRIMA}/en`, `${dopo("com")}/`],
  ["tecnolambro.com · WR-90", `${PRIMA}/en/products/flexible-waveguide/wr-90`, `${dopo("com")}/products/flexible-waveguide/wr-90`],
];
const port = 9600 + Math.floor(Math.random() * 60);
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`, "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const med = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const dati = {};
// un giro a vuoto: scalda server, immagini e browser
for (const c of CASI) for (const u of [c[1], c[2]]) { const p = await browser.newPage(); await p.goto(u, { waitUntil: "load" }); await p.waitForTimeout(500); await p.close(); }
for (let i = 0; i < N; i++)
  for (const [nome, a, b] of CASI)
    for (const [k, u] of i % 2 ? [["dopo", b], ["prima", a]] : [["prima", a], ["dopo", b]]) {
      const { lhr } = await lighthouse(u, { port, logLevel: "error" });
      const v = (x) => lhr.audits[x].numericValue;
      const c = (x) => Math.round(lhr.categories[x].score * 100);
      ((dati[nome] ??= {})[k] ??= []).push({ perf: c("performance"), a11y: c("accessibility"), bp: c("best-practices"), seo: c("seo"), lcp: v("largest-contentful-paint"), tbt: v("total-blocking-time"), cls: v("cumulative-layout-shift"), kib: v("total-byte-weight") / 1024, pc: lhr.environment.benchmarkIndex, seoKo: lhr.categories.seo.auditRefs.filter((r) => lhr.audits[r.id].score === 0).map((r) => r.id).join() });
    }
await browser.close();
const righe = Object.entries(dati).flatMap(([nome, d]) => ["prima", "dopo"].map((k) => { const m = (x) => med(d[k].map((r) => r[x])); return `| ${nome} | ${k} | ${m("perf")} | ${(m("lcp") / 1000).toFixed(2)} s | ${Math.round(m("tbt"))} ms | ${m("cls").toFixed(3)} | ${Math.round(m("kib"))} KiB | ${m("a11y")} | ${m("bp")} | ${m("seo")} | ${Math.round(m("pc"))} | ${d[k][0].seoKo}`; }));
const tabella = ["| Pagina | | Perf | LCP | TBT | CLS | Peso | A11y | BP | SEO | Indice PC | SEO non passati", "|---|---|---|---|---|---|---|---|---|---|---|---|", ...righe].join("\n");
console.log(tabella);
mkdirSync("lighthouse", { recursive: true });
writeFileSync("lighthouse/domini-24-12.json", JSON.stringify(dati, null, 2));
