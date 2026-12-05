#!/usr/bin/env node
/**
 * Compiti lunghi del thread principale dopo il primo disegno (sono quelli che fanno il «tempo di blocco»,
 * TBT): per ognuno quando parte, quanto dura (tempo di CPU) e cosa contiene (script eseguiti, funzioni,
 * stile, layout). Serve a capire cosa spezzare o rimandare.
 *   BASE=http://localhost:3481 [SOGLIA=20] [GIRI=3] node scripts/compiti-lunghi.mjs /percorso
 */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const BASE = (process.env.BASE ?? "http://localhost:3481").replace(/\/$/, "");
const percorso = process.argv[2] ?? "/";
const SOGLIA = Number(process.env.SOGLIA ?? 20) * 1000;
const GIRI = Number(process.env.GIRI ?? 3);
const file = (process.env.TEMP ?? ".") + `/traccia-compiti-${process.pid}.json`;
const browser = await chromium.launch();
for (let i = 0; i <= GIRI; i++) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("about:blank");
  await browser.startTracing(page, { path: file, categories: ["toplevel", "devtools.timeline", "loading", "blink.user_timing"] });
  await page.goto(BASE + percorso, { waitUntil: "load" });
  await page.waitForTimeout(4000);
  await browser.stopTracing();
  await ctx.close();
  if (!i) continue; // primo giro: scalda il server
  const ev = JSON.parse(readFileSync(file, "utf8")).traceEvents;
  const nav = ev.filter((e) => e.name === "navigationStart" && e.args?.data?.documentLoaderURL?.startsWith(BASE)).pop();
  const t0 = nav.ts, ms = (t) => Math.round((t - t0) / 1000);
  const fcp = ev.find((e) => e.name === "firstContentfulPaint" && e.ts > t0);
  const mio = (e) => e.pid === nav.pid && e.tid === nav.tid;
  const compiti = ev.filter((e) => (e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask") && mio(e) && e.ts >= fcp.ts && (e.dur ?? 0) >= SOGLIA).sort((a, b) => a.ts - b.ts);
  const dentro = ev.filter((e) => mio(e) && e.ph === "X" && ["EvaluateScript", "FunctionCall", "UpdateLayoutTree", "Layout", "Paint", "ParseHTML", "TimerFire", "FireAnimationFrame", "FireIdleCallback", "EventDispatch", "v8.compile", "RunMicrotasks", "MajorGC", "MinorGC"].includes(e.name));
  let blocco = 0;
  console.log(`\n${BASE}${percorso} · giro ${i} · primo disegno ${ms(fcp.ts)} ms`);
  for (const c of compiti) {
    const d = Math.round((c.tdur ?? c.dur) / 1000);
    blocco += Math.max(0, d - 50);
    const figli = dentro.filter((e) => e.ts >= c.ts && e.ts <= c.ts + c.dur && (e.dur ?? 0) > 2000)
      .map((e) => `${e.name === "UpdateLayoutTree" ? "Stile" : e.name}${e.args?.data?.url ? ":" + String(e.args.data.url).split("/").pop().slice(0, 22) : e.args?.data?.type ? ":" + e.args.data.type : ""} ${Math.round((e.tdur ?? e.dur) / 1000)}`);
    console.log(`  ${String(ms(c.ts)).padStart(5)} ms · ${String(d).padStart(4)} ms · ${[...new Set(figli)].slice(0, 9).join(" · ")}`);
  }
  console.log(`  blocco (somma delle parti oltre 50 ms, senza rallentamento): ${blocco} ms · compiti ≥ ${SOGLIA / 1000} ms: ${compiti.length}`);
}
await browser.close();
