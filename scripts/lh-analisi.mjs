#!/usr/bin/env node
/** Una misura Lighthouse telefono con il dettaglio di cosa pesa sull'LCP. Uso: BASE_URL=... [CPU=1.4] node scripts/lh-analisi.mjs /percorso (CPU: rallentamento su PC lento, 4 × indice / 2500) */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
const BASE = (process.env.BASE_URL ?? "http://localhost:3470").replace(/\/$/, "");
const port = 9500 + Math.floor(Math.random() * 60);
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
try {
  const r = await lighthouse(BASE + (process.argv[2] ?? "/"), { port, logLevel: "error", onlyCategories: ["performance"] }, process.env.CPU ? { extends: "lighthouse:default", settings: { throttling: { rttMs: 150, throughputKbps: 1638.4, requestLatencyMs: 562.5, downloadThroughputKbps: 1474.56, uploadThroughputKbps: 675, cpuSlowdownMultiplier: Number(process.env.CPU) } } } : undefined);
  console.log("indice PC", Math.round(r.lhr.environment.benchmarkIndex), "· CPU", process.env.CPU ?? 4);
  const a = r.lhr.audits;
  console.log("perf", Math.round(r.lhr.categories.performance.score * 100), "FCP", Math.round(a["first-contentful-paint"].numericValue), "LCP", Math.round(a["largest-contentful-paint"].numericValue), "TBT", Math.round(a["total-blocking-time"].numericValue), "SI", Math.round(a["speed-index"].numericValue), "CLS", a["cumulative-layout-shift"].numericValue);
  for (const id of ["lcp-breakdown-insight", "lcp-discovery-insight", "render-blocking-insight", "largest-contentful-paint-element"]) {
    const d = a[id]?.details;
    if (d) console.log(id, JSON.stringify(d).slice(0, 1500));
  }
  const reqs = a["network-requests"].details.items;
  for (const q of reqs) console.log(String(Math.round(q.transferSize / 1024)).padStart(5), "KiB", String(Math.round(q.networkRequestTime)).padStart(6), String(Math.round(q.networkEndTime)).padStart(6), q.resourceType.padEnd(10), q.priority.padEnd(8), q.url.replace(BASE, "").slice(0, 90));
  console.log("mainthread", JSON.stringify(a["mainthread-work-breakdown"].details.items.map((x) => [x.groupLabel, Math.round(x.duration)])));
  console.log("bootup", JSON.stringify(a["bootup-time"].details.items.map((x) => [x.url.replace(BASE, "").slice(-50), Math.round(x.total), Math.round(x.scripting)])));
} finally {
  await browser.close();
}
