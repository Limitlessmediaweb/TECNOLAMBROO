#!/usr/bin/env node
/** Quali script partono PRIMA del disegno più grande (LCP)? Sono quelli che Lighthouse conta come bloccanti. Uso: node scripts/ordine-script.mjs traccia.json BASE */
import { readFileSync } from "node:fs";
const ev = JSON.parse(readFileSync(process.argv[2], "utf8")).traceEvents;
const BASE = process.argv[3] ?? "http://localhost:3472";
const nav = ev.find((e) => e.name === "navigationStart" && e.args?.data?.documentLoaderURL?.startsWith(BASE));
const t0 = nav.ts;
const lcp = ev.filter((e) => e.name === "largestContentfulPaint::Candidate").pop();
const fcp = ev.find((e) => e.name === "firstContentfulPaint" && e.ts > t0);
console.log("FCP", Math.round((fcp.ts - t0) / 1000), "LCP", Math.round((lcp.ts - t0) / 1000));
for (const e of ev.filter((e) => e.name === "EvaluateScript" && e.pid === nav.pid && e.ts > t0).sort((a, b) => a.ts - b.ts).slice(0, 30))
  console.log(String(Math.round((e.ts - t0) / 1000)).padStart(6), String(Math.round(e.dur / 1000)).padStart(4), e.ts < lcp.ts ? "PRIMA" : "dopo ", String(e.args?.data?.url ?? "").replace(BASE, "").slice(-50));
for (const e of ev.filter((e) => e.name === "ResourceFinish" && e.ts > t0 && e.ts < lcp.ts)) console.log("  finito prima di LCP:", e.args.data.requestId, Math.round((e.ts - t0) / 1000), e.args.data.encodedDataLength);
