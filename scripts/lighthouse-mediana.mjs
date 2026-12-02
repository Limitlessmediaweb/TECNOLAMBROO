#!/usr/bin/env node
/**
 * Lighthouse in modalità telefono (profilo predefinito: Moto G Power, 4G lento, CPU 4×), N misure di
 * fila sulla stessa pagina e MEDIANA di ogni metrica. Da lanciare a PC scarico.
 *   BASE_URL=http://localhost:3403 node scripts/lighthouse-mediana.mjs / home-dopo [misure=3]
 * Obiettivi della parte B: LCP < 2,5 s · TBT < 200 ms · CLS < 0,1 · peso della pagina non maggiore di prima.
 * Uscita: lighthouse/<nome>.mediana.json (+ il report HTML della misura mediana per la Performance).
 * `benchmarkIndex` dice quanto era libero il PC: sotto ~1000 le misure di TBT e LCP non sono affidabili.
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3403").replace(/\/$/, "");
const path = process.argv[2] ?? "/";
const nome = (process.argv[3] ?? "home").replace(/[^\w-]/g, "");
const N = Number(process.argv[4] ?? 3);
const port = 9340 + Math.floor(Math.random() * 40);

const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
// GPU=1: usa la scheda video vera (come un telefono reale). Senza, Chromium headless disegna il WebGL
// in software e ogni pagina con il 3D risulta bloccata per secondi: non e` il comportamento reale.
const gpu = process.env.GPU === "1" ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [];
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`, ...gpu] });
const misure = [];
const report = [];
try {
  for (let i = 0; i < N; i++) {
    const r = await lighthouse(BASE + path, { port, output: ["html"], logLevel: "error", onlyCategories: ["performance"] });
    const a = r.lhr.audits;
    const m = {
      performance: Math.round(r.lhr.categories.performance.score * 100),
      lcp: Math.round(a["largest-contentful-paint"].numericValue),
      tbt: Math.round(a["total-blocking-time"].numericValue),
      cls: Math.round(a["cumulative-layout-shift"].numericValue * 1000) / 1000,
      fcp: Math.round(a["first-contentful-paint"].numericValue),
      si: Math.round(a["speed-index"].numericValue),
      pesoKiB: Math.round(a["total-byte-weight"].numericValue / 1024),
      richieste: a["network-requests"]?.details?.items?.length ?? null,
      benchmarkIndex: Math.round(r.lhr.environment.benchmarkIndex),
      taskLunghi: (a["long-tasks"]?.details?.items ?? []).slice(0, 4).map((t) => `${Math.round(t.duration)} ms ${String(t.url ?? "").split("/").pop().slice(0, 40)}`),
    };
    misure.push(m);
    report.push(r.report[0]);
    console.log(`misura ${i + 1}: perf ${m.performance} · LCP ${(m.lcp / 1000).toFixed(2)} s · TBT ${m.tbt} ms · CLS ${m.cls} · peso ${m.pesoKiB} KiB · indice PC ${m.benchmarkIndex} · ${m.taskLunghi.join(", ")}`);
  }
} finally {
  await browser.close();
}
const med = Object.fromEntries(["performance", "lcp", "tbt", "cls", "fcp", "si", "pesoKiB", "benchmarkIndex"].map((k) => [k, mediana(misure.map((m) => m[k]))]));
mkdirSync("lighthouse", { recursive: true });
const iMed = misure.findIndex((m) => m.performance === med.performance);
writeFileSync(`lighthouse/${nome}.mediana.json`, JSON.stringify({ url: BASE + path, quando: new Date().toISOString(), misure, mediana: med }, null, 2));
writeFileSync(`lighthouse/${nome}.report.html`, report[Math.max(0, iMed)]);
const okLcp = med.lcp < 2500;
const okTbt = med.tbt < 200;
const okCls = med.cls < 0.1;
console.log(`MEDIANA di ${N}: perf ${med.performance} · LCP ${(med.lcp / 1000).toFixed(2)} s ${okLcp ? "✓" : "✗"} · TBT ${med.tbt} ms ${okTbt ? "✓" : "✗"} · CLS ${med.cls} ${okCls ? "✓" : "✗"} · peso ${med.pesoKiB} KiB · indice PC ${med.benchmarkIndex}`);
