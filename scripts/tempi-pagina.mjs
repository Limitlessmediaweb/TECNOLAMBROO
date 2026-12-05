#!/usr/bin/env node
/** Tempi veri (senza rallentamenti) del primo disegno: FCP, LCP, compiti lunghi, nodi DOM. Uso: BASE=... node scripts/tempi-pagina.mjs /percorso [cpu=1] */
import { chromium } from "playwright";
const BASE = (process.env.BASE ?? "http://localhost:3472").replace(/\/$/, "");
const cpu = Number(process.argv[3] ?? 1);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
await page.addInitScript(() => {
  window.__t = { lcp: [], lunghi: [], paint: [] };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__t.lcp.push([Math.round(e.startTime), e.element?.className || e.element?.tagName, Math.round(e.size)]))).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__t.lunghi.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__t.paint.push([e.name, Math.round(e.startTime)]))).observe({ type: "paint", buffered: true });
});
await cdp.send("Performance.enable");
await page.goto(BASE + (process.argv[2] ?? "/"), { waitUntil: "load" });
await page.waitForTimeout(3000);
const t = await page.evaluate(() => ({ ...window.__t, nodi: document.querySelectorAll("*").length, html: document.documentElement.outerHTML.length, dcl: Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd), load: Math.round(performance.getEntriesByType("navigation")[0].loadEventEnd), risposta: Math.round(performance.getEntriesByType("navigation")[0].responseEnd) }));
const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
console.log(JSON.stringify(t));
console.log("LayoutCount", m.LayoutCount, "RecalcStyleCount", m.RecalcStyleCount, "LayoutDuration", Math.round(m.LayoutDuration * 1000), "RecalcStyleDuration", Math.round(m.RecalcStyleDuration * 1000), "ScriptDuration", Math.round(m.ScriptDuration * 1000), "TaskDuration", Math.round(m.TaskDuration * 1000));
await browser.close();
