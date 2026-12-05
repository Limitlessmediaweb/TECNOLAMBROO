#!/usr/bin/env node
/** Primo layout «a freddo» (browser appena aperto) con varianti di CSS: quanto pesano i font. */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3472").replace(/\/$/, "");
const percorso = process.argv[2] ?? "/";
const varianti = JSON.parse(process.env.VARIANTI ?? "{}");
for (const [nome, css] of Object.entries({ base: "", ...varianti })) {
  const giri = [];
  for (let i = 0; i < 5; i++) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    // la variante entra nell'HTML stesso (in fondo all'head): vale dal primo layout
    if (css) await page.route(BASE + percorso, async (route) => { const r = await route.fetch(); const html = (await r.text()).replace("</head>", `<style>${css}</style></head>`); await route.fulfill({ response: r, body: html }); });
    // BLOCCA=testo: annulla le richieste il cui indirizzo contiene quel testo (es. un font)
    if (process.env.BLOCCA && nome !== "base") await page.route((u) => u.href.includes(process.env.BLOCCA), (r) => r.abort());
    const file = (process.env.TEMP ?? ".") + "/traccia-freddo.json";
    await browser.startTracing(page, { path: file, categories: ["devtools.timeline", "loading", "blink.user_timing"] });
    await page.goto(BASE + percorso, { waitUntil: "load" });
    await page.waitForTimeout(1200);
    await browser.stopTracing();
    await browser.close();
    const ev = JSON.parse(readFileSync(file, "utf8")).traceEvents;
    const nav = ev.find((e) => e.name === "navigationStart" && e.args?.data?.documentLoaderURL?.startsWith(BASE));
    const fcp = ev.find((e) => e.name === "firstContentfulPaint" && e.ts > nav.ts);
    const fine = fcp ? fcp.ts : nav.ts + 1500000;
    const prima = ev.filter((e) => e.pid === nav.pid && e.tid === nav.tid && e.ts > nav.ts && e.ts < fine);
    const somma = (n) => Math.round(prima.filter((e) => e.name === n).reduce((s, e) => s + (e.dur ?? 0), 0) / 1000);
    giri.push({ fcp: fcp ? Math.round((fcp.ts - nav.ts) / 1000) : null, layout: somma("Layout"), stile: somma("UpdateLayoutTree"), script: somma("EvaluateScript") });
  }
  giri.sort((a, b) => a.layout - b.layout);
  console.log(nome.padEnd(26), JSON.stringify(giri[2]));
}
