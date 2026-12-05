#!/usr/bin/env node
/**
 * Lighthouse completo (Performance, Accessibilità, Best Practices, SEO) in modalità telefono
 * (profilo standard: Moto G Power, 4G lento, CPU 4×) e PC (preset desktop), N misure per pagina e
 * MEDIANA di ogni valore. Da lanciare sulla build di produzione (`next start`), a PC scarico.
 *
 *   BASE_URL=http://localhost:3470 node scripts/lighthouse-premium.mjs prima [misure=3] [pagine=/,/configuratore]
 *
 * Uscita: lighthouse/premium-<nome>.json e una tabella in console.
 * GPU=1 usa la scheda video vera (senza, Chromium headless disegna il WebGL in software).
 * CPU_MULT regola il rallentamento della CPU del profilo telefono quando il PC è lento o occupato
 * (indice Lighthouse sotto ~2500): un numero fisso (es. CPU_MULT=1.4) oppure CPU_MULT=auto, che fa una
 * misura di taratura e usa 4 × indice / 2500 (minimo 1), come indica la documentazione di Lighthouse.
 * Senza CPU_MULT resta il profilo standard (4×). Il PC (preset desktop) è già a 1× e non cambia.
 * SOLO=telefono (o SOLO=pc) misura un solo modo.
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import desktopConfig from "lighthouse/core/config/desktop-config.js";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3470").replace(/\/$/, "");
const nome = (process.argv[2] ?? "misura").replace(/[^\w-]/g, "");
const N = Number(process.argv[3] ?? 3);
const pagine = (process.argv[4] ?? "/,/configuratore").split(",");
const port = 9400 + Math.floor(Math.random() * 60);
const gpu = process.env.GPU === "1" ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : [];

/** Profilo telefono standard con un rallentamento CPU diverso da 4× (per PC lenti: vedi CPU_MULT). */
const telefonoCon = (cpu) => ({ extends: "lighthouse:default", settings: { throttling: { rttMs: 150, throughputKbps: 1638.4, requestLatencyMs: 562.5, downloadThroughputKbps: 1474.56, uploadThroughputKbps: 675, cpuSlowdownMultiplier: cpu } } });
let cpuMult = 4;
let indiceTaratura = null;

const mediana = (v) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
const CAMPI = ["performance", "accessibility", "bestPractices", "seo", "lcp", "tbt", "cls", "fcp", "si", "inp", "jsKiB", "pesoKiB", "indicePC"];

const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`, ...gpu] });
const risultati = [];
try {
  if (process.env.CPU_MULT === "auto") {
    // taratura: due misure brevi, si tiene l'indice più alto (il più vicino al PC senza disturbi)
    const indici = [];
    for (let i = 0; i < 2; i++) indici.push((await lighthouse(BASE + pagine[0], { port, output: [], logLevel: "error", onlyAudits: ["first-contentful-paint"] })).lhr.environment.benchmarkIndex);
    indiceTaratura = Math.round(Math.max(...indici));
    cpuMult = Math.max(1, Math.min(4, Math.round(((4 * indiceTaratura) / 2500) * 100) / 100));
  } else if (process.env.CPU_MULT) cpuMult = Math.max(1, Number(process.env.CPU_MULT));
  console.log(`Telefono: rallentamento CPU ${cpuMult}×${indiceTaratura ? ` (taratura: indice PC ${indiceTaratura}, riferimento 2500)` : cpuMult === 4 ? " (profilo standard)" : " (CPU_MULT)"}`);
  for (const pagina of pagine) {
    for (const modo of ["telefono", "pc"].filter((m) => !process.env.SOLO || process.env.SOLO === m)) {
      const misure = [];
      for (let i = 0; i < N; i++) {
        const r = await lighthouse(BASE + pagina, { port, output: ["html"], logLevel: "error" }, modo === "pc" ? desktopConfig : cpuMult === 4 ? undefined : telefonoCon(cpuMult));
        const a = r.lhr.audits;
        const c = r.lhr.categories;
        const richieste = a["network-requests"]?.details?.items ?? [];
        const js = richieste.filter((x) => x.resourceType === "Script").reduce((s, x) => s + (x.transferSize || 0), 0);
        const m = {
          performance: Math.round(c.performance.score * 100),
          accessibility: Math.round(c.accessibility.score * 100),
          bestPractices: Math.round(c["best-practices"].score * 100),
          seo: Math.round(c.seo.score * 100),
          lcp: Math.round(a["largest-contentful-paint"].numericValue),
          tbt: Math.round(a["total-blocking-time"].numericValue),
          cls: Math.round(a["cumulative-layout-shift"].numericValue * 1000) / 1000,
          fcp: Math.round(a["first-contentful-paint"].numericValue),
          si: Math.round(a["speed-index"].numericValue),
          inp: Math.round(a["max-potential-fid"]?.numericValue ?? 0),
          jsKiB: Math.round(js / 1024),
          pesoKiB: Math.round(a["total-byte-weight"].numericValue / 1024),
          indicePC: Math.round(r.lhr.environment.benchmarkIndex),
          lcpElemento: a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 120) ?? "",
          falliti: Object.values(a)
            .filter((x) => x.score !== null && x.score < 0.9 && x.scoreDisplayMode !== "informative" && x.scoreDisplayMode !== "manual" && x.scoreDisplayMode !== "notApplicable")
            .map((x) => x.id),
        };
        misure.push(m);
        if (i === 0) {
          mkdirSync("lighthouse", { recursive: true });
          writeFileSync(`lighthouse/premium-${nome}-${pagina.replace(/\W/g, "") || "home"}-${modo}.html`, r.report[0]);
        }
        console.log(`${pagina} ${modo} #${i + 1}: perf ${m.performance} a11y ${m.accessibility} bp ${m.bestPractices} seo ${m.seo} · LCP ${(m.lcp / 1000).toFixed(2)}s TBT ${m.tbt}ms CLS ${m.cls} · JS ${m.jsKiB}KiB · indice ${m.indicePC}`);
      }
      const med = Object.fromEntries(CAMPI.map((k) => [k, mediana(misure.map((m) => m[k]))]));
      risultati.push({ pagina, modo, mediana: med, misure });
    }
  }
} finally {
  await browser.close();
}
mkdirSync("lighthouse", { recursive: true });
writeFileSync(`lighthouse/premium-${nome}.json`, JSON.stringify({ base: BASE, quando: new Date().toISOString(), cpuTelefono: cpuMult, indiceTaratura, risultati }, null, 2));
console.log(`\nTelefono a CPU ${cpuMult}×${indiceTaratura ? ` (indice di taratura ${indiceTaratura})` : ""}`);
console.log("| Pagina | Modo | Perf | A11y | BP | SEO | LCP | FCP | TBT | CLS | JS | Indice PC |\n|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of risultati) {
  const m = r.mediana;
  console.log(`| ${r.pagina} | ${r.modo} | ${m.performance} | ${m.accessibility} | ${m.bestPractices} | ${m.seo} | ${(m.lcp / 1000).toFixed(2)} s | ${(m.fcp / 1000).toFixed(2)} s | ${m.tbt} ms | ${m.cls} | ${m.jsKiB} KiB | ${m.indicePC} |`);
}
