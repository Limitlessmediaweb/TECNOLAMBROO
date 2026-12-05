#!/usr/bin/env node
/** Traccia del caricamento: i compiti del thread principale più lunghi. Uso: BASE=... node scripts/traccia-pagina.mjs /percorso [cpu=1] [fino-a-ms=1500] */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3472").replace(/\/$/, "");
const cpu = Number(process.argv[3] ?? 1);
const fino = Number(process.argv[4] ?? 1500);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
const file = (process.env.TEMP ?? ".") + "/traccia-tl.json";
await browser.startTracing(page, { path: file, categories: ["devtools.timeline", "blink.user_timing", "loading", "disabled-by-default-devtools.timeline"] });
await page.goto(BASE + (process.argv[2] ?? "/"), { waitUntil: "load" });
await page.waitForTimeout(2500);
await browser.stopTracing();
await browser.close();
const ev = JSON.parse(readFileSync(file, "utf8")).traceEvents;
const nav = ev.find((e) => e.name === "navigationStart" && e.args?.data?.documentLoaderURL?.startsWith(BASE));
const t0 = nav.ts;
const main = nav.tid, pid = nav.pid;
const nomi = new Set(["Layout", "UpdateLayoutTree", "ParseHTML", "EvaluateScript", "FunctionCall", "Paint", "PrePaint", "Layerize", "v8.compile", "ParseAuthorStyleSheet", "RunTask", "TimerFire", "FireAnimationFrame", "RunMicrotasks", "EventDispatch", "firstContentfulPaint", "largestContentfulPaint::Candidate"]);
const righe = ev.filter((e) => e.pid === pid && e.tid === main && nomi.has(e.name) && (e.dur ?? 0) / 1000 >= (e.name === "RunTask" ? 20 : 4) || ["firstContentfulPaint", "largestContentfulPaint::Candidate"].includes(e.name)).filter((e) => (e.ts - t0) / 1000 < fino).sort((a, b) => a.ts - b.ts);
for (const e of righe) {
  const d = e.args?.data ?? e.args?.beginData ?? {};
  const extra = d.url ? String(d.url).replace(BASE, "").slice(-60) : d.elementCount ? `elementi ${d.elementCount}` : d.dirtyObjects !== undefined ? `sporchi ${d.dirtyObjects}/${d.totalObjects}` : d.functionName ? `${d.functionName} ${String(d.url ?? "").slice(-40)}` : d.type ?? "";
  console.log(String(Math.round((e.ts - t0) / 1000)).padStart(6), String(Math.round((e.dur ?? 0) / 1000)).padStart(5), e.name.padEnd(22), extra);
}
const tot = {};
for (const e of ev) if (e.pid === pid && e.tid === main && ["Layout", "UpdateLayoutTree", "Paint", "PrePaint", "EvaluateScript", "FunctionCall", "ParseHTML", "Layerize"].includes(e.name)) { tot[e.name] = tot[e.name] ?? [0, 0]; tot[e.name][0]++; tot[e.name][1] += (e.dur ?? 0) / 1000; }
console.log("totali:", Object.entries(tot).map(([k, [n, d]]) => `${k} ${n}× ${Math.round(d)}ms`).join(" · "));
