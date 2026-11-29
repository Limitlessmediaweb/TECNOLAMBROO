#!/usr/bin/env node
/**
 * Lighthouse mobile prima/dopo sulle stesse pagine, alternando i due server a ogni giro
 * (così il rumore del PC pesa uguale sulle due versioni). Riporta la mediana di RUNS giri.
 * Uso: PRIMA=http://localhost:3301 DOPO=http://localhost:3302 RUNS=3 node scripts/lighthouse-compare.mjs
 * Output: test-output/lighthouse-compare.json
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";

const SERVERS = { prima: process.env.PRIMA ?? "http://localhost:3301", dopo: process.env.DOPO ?? "http://localhost:3302" };
const RUNS = Number(process.env.RUNS ?? 3);
const PAGES = (process.env.PAGES ?? "/it,/it/prodotti,/it/prodotti/guida-flessibile-twistabile,/it/su-misura,/it/azienda,/it/contatti,/it/configuratore").split(",");
const port = 9334;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const out = {};
try {
  for (const path of PAGES) {
    const runs = { prima: [], dopo: [] };
    for (let i = 0; i < RUNS; i++) {
      for (const k of i % 2 ? ["dopo", "prima"] : ["prima", "dopo"]) {
        const r = await lighthouse(SERVERS[k] + path, { port, logLevel: "error", onlyCategories: ["performance"] });
        const a = r.lhr.audits;
        runs[k].push({
          perf: Math.round(r.lhr.categories.performance.score * 100),
          fcp: a["first-contentful-paint"].numericValue,
          lcp: a["largest-contentful-paint"].numericValue,
          tbt: a["total-blocking-time"].numericValue,
          cls: a["cumulative-layout-shift"].numericValue,
          si: a["speed-index"].numericValue,
        });
      }
    }
    out[path] = {};
    for (const k of ["prima", "dopo"]) {
      const m = (f) => med(runs[k].map((x) => x[f]));
      out[path][k] = { perf: m("perf"), fcp: +(m("fcp") / 1000).toFixed(1), lcp: +(m("lcp") / 1000).toFixed(1), tbt: Math.round(m("tbt")), cls: +m("cls").toFixed(3), si: +(m("si") / 1000).toFixed(1), giri: runs[k].map((x) => x.perf) };
    }
    const p = out[path].prima;
    const d = out[path].dopo;
    console.log(`${path.padEnd(40)} Perf ${p.perf}→${d.perf}  LCP ${p.lcp}→${d.lcp}s  TBT ${p.tbt}→${d.tbt}ms  CLS ${p.cls}→${d.cls}  FCP ${p.fcp}→${d.fcp}s  (giri ${p.giri}/${d.giri})`);
  }
} finally {
  await browser.close();
}
mkdirSync("test-output", { recursive: true });
writeFileSync("test-output/lighthouse-compare.json", JSON.stringify(out, null, 2));
