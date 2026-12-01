#!/usr/bin/env node
/**
 * Profilo dei blocchi (parte B): apre una pagina come un telefono (CPU rallentata 4×), registra i
 * «long task» (> 50 ms, cioè i momenti in cui la pagina non risponde) con il profilo CPU di Chrome e
 * dice quali funzioni li causano. Conta anche contesti WebGL e disegni al secondo a pagina ferma.
 *   BASE_URL=http://localhost:3403 node scripts/profilo-blocchi.mjs /            (home)
 *   BASE_URL=... node scripts/profilo-blocchi.mjs /dev/3d desktop
 * Uscita: test-output/profilo/<nome>.json e riepilogo in console.
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = (process.env.BASE_URL ?? "http://localhost:3403").replace(/\/$/, "");
const path = process.argv[2] ?? "/";
const desktop = process.argv[3] === "desktop";
const nome = (process.argv[4] ?? `${path.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "") || "home"}-${desktop ? "desktop" : "telefono"}`).slice(0, 60);
const RALLENTA = desktop ? 1 : 4;

const browser = await chromium.launch({ args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const ctx = await browser.newContext(desktop ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 412, height: 823 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (Linux; Android 13; moto g power) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36" });
const page = await ctx.newPage();
const errori = [];
page.on("console", (m) => (m.type() === "error" || /WebGL|context/i.test(m.text())) && errori.push(`${m.type()}: ${m.text()}`));
page.on("pageerror", (e) => errori.push(`pageerror: ${e.message}`));
await page.addInitScript(() => {
  window.__lt = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__lt.push({ inizio: Math.round(e.startTime), durata: Math.round(e.duration) });
  }).observe({ type: "longtask", buffered: true });
  window.__gl = { contesti: 0, disegni: 0, persi: 0 };
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...a) {
    const c = orig.call(this, tipo, ...a);
    if (c && /webgl/i.test(tipo) && !this.__contato) {
      this.__contato = true;
      window.__gl.contesti++;
      this.addEventListener("webglcontextlost", () => window.__gl.persi++);
      for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) {
        const o = c[f];
        if (o) c[f] = function (...x) { window.__gl.disegni++; return o.apply(this, x); };
      }
    }
    return c;
  };
});
const cdp = await ctx.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: RALLENTA });
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
await cdp.send("Profiler.start");
const t0 = Date.now();
await page.goto(BASE + path, { waitUntil: "load" });
await page.locator("button", { hasText: /Rifiuta|Decline|Reject/ }).click({ timeout: 2500 }).catch(() => {});
await page.waitForTimeout(7000);
const dopoCarico = await page.evaluate(() => ({ lt: window.__lt.slice(), gl: { ...window.__gl }, renderer: (() => { try { const c = document.createElement("canvas").getContext("webgl"); const e = c.getExtension("WEBGL_debug_renderer_info"); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; } catch { return "?"; } })() }));
// pagina ferma in cima: quanti disegni WebGL al secondo?
const fermo = async (secondi) => {
  const a = await page.evaluate(() => window.__gl.disegni);
  await page.waitForTimeout(secondi * 1000);
  return Math.round(((await page.evaluate(() => window.__gl.disegni)) - a) / secondi);
};
const disegniFermoInCima = await fermo(4);
// scorrimento lento di tutta la pagina
const altezza = await page.evaluate(() => document.documentElement.scrollHeight);
const prima = (await page.evaluate(() => window.__lt.length));
for (let y = 0; y < altezza; y += 220) {
  await page.mouse.wheel(0, 220);
  await page.waitForTimeout(70);
}
await page.waitForTimeout(1500);
const disegniFermoInFondo = await fermo(4);
const { profile } = await cdp.send("Profiler.stop");
const fine = await page.evaluate(() => ({ lt: window.__lt.slice(), gl: { ...window.__gl } }));
await browser.close();

// funzioni più costose (tempo proprio) dal profilo CPU
const tempo = new Map();
const dt = profile.timeDeltas;
const perId = new Map(profile.nodes.map((n) => [n.id, n]));
profile.samples.forEach((id, i) => {
  const n = perId.get(id);
  const f = n.callFrame;
  if (!f.url && /^\((idle|program|garbage collector)\)$/.test(f.functionName)) return;
  const chiave = `${f.functionName || "(anonima)"} · ${f.url.split("/").pop().slice(0, 34)}:${f.lineNumber}`;
  tempo.set(chiave, (tempo.get(chiave) ?? 0) + (dt[i] ?? 0) / 1000);
});
const perFile = new Map();
profile.samples.forEach((id, i) => {
  const f = perId.get(id).callFrame;
  if (!f.url) return;
  const k = f.url.split("/").pop().slice(0, 40);
  perFile.set(k, (perFile.get(k) ?? 0) + (dt[i] ?? 0) / 1000);
});
const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)} ms  ${k}`);
// chi chiama le tre funzioni più costose (catena dal basso verso l'alto)
const padre = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) padre.set(c, n.id);
const perNodo = new Map();
profile.samples.forEach((id, i) => perNodo.set(id, (perNodo.get(id) ?? 0) + (dt[i] ?? 0) / 1000));
const catene = [...perNodo.entries()]
  .filter(([id]) => perId.get(id).callFrame.url)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3)
  .map(([id, ms]) => {
    const passi = [];
    for (let x = id; x !== undefined && passi.length < 14; x = padre.get(x)) {
      const f = perId.get(x).callFrame;
      passi.push(`${f.functionName || "(anonima)"}@${f.url.split("/").pop().slice(0, 14)}:${f.lineNumber}:${f.columnNumber}`);
    }
    return `${Math.round(ms)} ms ← ${passi.join(" ← ")}`;
  });
const ltCarico = dopoCarico.lt;
const ltScorri = fine.lt.slice(prima);
const somma = (l) => l.reduce((s, x) => s + x.durata, 0);
const blocco = (l) => l.reduce((s, x) => s + Math.max(0, x.durata - 50), 0);
const out = {
  url: BASE + path,
  profilo: desktop ? "desktop" : `telefono (CPU ${RALLENTA}×)`,
  gpu: dopoCarico.renderer,
  caricamento: { taskLunghi: ltCarico.length, peggiore: Math.max(0, ...ltCarico.map((x) => x.durata)), tempoBloccato: blocco(ltCarico), elenco: ltCarico },
  scorrimento: { taskLunghi: ltScorri.length, peggiore: Math.max(0, ...ltScorri.map((x) => x.durata)), tempoBloccato: blocco(ltScorri), totale: somma(ltScorri) },
  webgl: { contesti: fine.gl.contesti, persi: fine.gl.persi, disegniAlSecondoFermoInCima: disegniFermoInCima, disegniAlSecondoFermoInFondo: disegniFermoInFondo },
  funzioni: top(tempo, 22),
  catene,
  file: top(perFile, 10),
  errori,
  durataMs: Date.now() - t0,
};
mkdirSync("test-output/profilo", { recursive: true });
writeFileSync(`test-output/profilo/${nome}.json`, JSON.stringify(out, null, 2));
console.log(`${out.url} · ${out.profilo} · GPU ${out.gpu}`);
console.log(`CARICAMENTO: ${ltCarico.length} task lunghi, il peggiore ${out.caricamento.peggiore} ms, tempo bloccato ${out.caricamento.tempoBloccato} ms → ${ltCarico.map((x) => `${x.durata}ms@${x.inizio}`).join(" ")}`);
console.log(`SCORRIMENTO: ${ltScorri.length} task lunghi, il peggiore ${out.scorrimento.peggiore} ms, tempo bloccato ${out.scorrimento.tempoBloccato} ms`);
console.log(`WEBGL: ${out.webgl.contesti} contesti (${out.webgl.persi} persi) · disegni/s a pagina ferma: in cima ${disegniFermoInCima}, in fondo ${disegniFermoInFondo}`);
console.log("FILE:\n  " + out.file.join("\n  "));
console.log("FUNZIONI:\n  " + out.funzioni.join("\n  "));
if (errori.length) console.log("ERRORI:", errori.slice(0, 5).join(" | "));
