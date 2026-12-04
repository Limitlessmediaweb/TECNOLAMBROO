#!/usr/bin/env node
/**
 * Lighthouse completo (Performance, Accessibilità, Best practice, SEO) su telefono e PC per le pagine
 * principali. Build di produzione in locale (`next start`).
 *   BASE_URL=http://localhost:3150 node scripts/lighthouse-4.mjs [nome-uscita]
 * Uscita: lighthouse/<nome>.json con i punteggi e le voci non superate per pagina.
 */
import { chromium } from "playwright";
import lighthouse from "lighthouse";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3150").replace(/\/$/, "");
const nome = (process.argv[2] ?? "lh4").replace(/[^\w-]/g, "");
const PAGES = (process.env.PAGES ?? "/,/prodotti,/prodotti/guida-flessibile-twistabile,/configuratore,/flange,/azienda,/contatti,/shop/richiesta").split(",");
const port = 9380 + Math.floor(Math.random() * 40);
const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] });
const out = [];
const desktop = { formFactor: "desktop", screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 } };
try {
  for (const path of PAGES) {
    for (const form of ["mobile", "desktop"]) {
      const r = await lighthouse(BASE + path, { port, logLevel: "error", output: "json" }, form === "desktop" ? { extends: "lighthouse:default", settings: desktop } : undefined);
      const c = r.lhr.categories;
      const fail = Object.values(c).flatMap((cat) =>
        cat.auditRefs.filter((a) => a.weight > 0 && r.lhr.audits[a.id].score !== null && r.lhr.audits[a.id].score < 0.9).map((a) => `${cat.id}:${a.id}`),
      );
      const row = { path, form, perf: Math.round(c.performance.score * 100), a11y: Math.round(c.accessibility.score * 100), bp: Math.round(c["best-practices"].score * 100), seo: Math.round(c.seo.score * 100), lcp: Math.round(r.lhr.audits["largest-contentful-paint"].numericValue), tbt: Math.round(r.lhr.audits["total-blocking-time"].numericValue), fail };
      row.dettagli = fail.filter((f) => f.startsWith("accessibility:")).map((f) => [f, (r.lhr.audits[f.split(":")[1]].details?.items ?? []).map((i) => i.node?.snippet ?? i.node?.selector).slice(0, 5)]);
      if (row.dettagli.length) console.log(JSON.stringify(row.dettagli));
      out.push(row);
      console.log(`${path.padEnd(42)} ${form.padEnd(7)} P${row.perf} A${row.a11y} B${row.bp} S${row.seo}  LCP ${row.lcp} TBT ${row.tbt}  ${fail.join(" ")}`);
    }
  }
} finally {
  await browser.close();
}
mkdirSync("lighthouse", { recursive: true });
writeFileSync(`lighthouse/${nome}.json`, JSON.stringify(out, null, 2));
