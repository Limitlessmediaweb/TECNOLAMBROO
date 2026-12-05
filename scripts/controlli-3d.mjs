#!/usr/bin/env node
/**
 * Controlli della parte B (3D, quote, PDF, memoria). Serve il sito avviato:
 *   BASE=http://localhost:3402 npm run test:3d
 *
 *  1. ogni famiglia e ogni flangia si apre nel visore di /dev/3d;
 *  2. le quote in scena (3D, fronte, lato) sono quelle attese dai parametri;
 *  3. flangia verniciata: colore solo sull'esterno, mai all'interno né sulla faccia frontale
 *     (materiali in scena + triangoli per zona + pixel della vista frontale);
 *  4. ogni PDF si apre, ha una pagina e contiene le quote come testo;
 *  5. un solo canvas / un solo contesto WebGL, nessun fotogramma a scena ferma, pixel ratio ≤ 2;
 *  6. 20 pezzi aperti di fila: geometrie, texture e memoria JS non crescono;
 *  7. zero errori in console.
 * Esce con codice 1 se un controllo fallisce. Report: test-output/3d-controlli/report.json
 */
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const BASE = (process.env.BASE ?? "http://localhost:3402").replace(/\/$/, "");
const TMP = join(ROOT, "test-output", "3d-controlli");
mkdirSync(TMP, { recursive: true });

const esiti = [];
const ok = (nome, passa, dettaglio = "") => {
  esiti.push({ nome, passa: Boolean(passa), dettaglio });
  console.log(`${passa ? "✓" : "✗"} ${nome}${dettaglio ? ` — ${dettaglio}` : ""}`);
};

/* ------------------------------------------------ geometria e dati (Node) */
const bundle = join(TMP, "controlli-entry.mjs");
await build({ entryPoints: [join(ROOT, "scripts", "3d", "controlli-entry.ts")], bundle: true, platform: "node", format: "esm", outfile: bundle, alias: { "@": join(ROOT, "src") }, logLevel: "warning" });
const M = await import(`${pathToFileURL(bundle).href}?t=${Date.now()}`);
const voci = M.voci();
const zone = M.controllaZoneFlange();
ok("flange: faccia frontale = «faccia», foro = «interno», niente «esterno» su faccia o foro, fori sull'interasse", zone.length === 0, zone.join(" | "));

/* ------------------------------------------------------------------- PDF */
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
const testoPdf = async (file) => {
  const compito = pdfjs.getDocument({ data: new Uint8Array(readFileSync(file)), useSystemFonts: false, verbosity: 0 });
  const doc = await compito.promise;
  const pagine = doc.numPages;
  const page = await doc.getPage(1);
  const items = (await page.getTextContent()).items.map((i) => i.str);
  await compito.destroy();
  return { pagine, testo: items.join("\n") };
};
const pdfRotti = [];
let pdfLetti = 0;
for (const v of voci) {
  const attese = M.quoteAttese(v.id);
  for (const cartella of ["disegno", "scheda"]) {
    const file = join(ROOT, "public", "download", cartella, `${M.idFile(v.id)}.pdf`);
    if (!existsSync(file)) {
      pdfRotti.push(`${cartella}/${v.id}: manca`);
      continue;
    }
    try {
      const { pagine, testo } = await testoPdf(file);
      pdfLetti++;
      const righe = testo.split("\n");
      const mancanti = cartella === "disegno" ? attese.pdf.filter((q) => !righe.includes(q) && !testo.includes(q)) : ["Misure in mm"].filter((q) => !testo.includes(q));
      if (pagine !== 1 || mancanti.length) pdfRotti.push(`${cartella}/${v.id}: pagine ${pagine}, mancano ${mancanti.join(", ")}`);
    } catch (e) {
      pdfRotti.push(`${cartella}/${v.id}: non si apre (${e.message})`);
    }
  }
}
ok(`PDF: ${pdfLetti} file si aprono, una pagina, quote presenti come testo`, pdfRotti.length === 0 && pdfLetti === voci.length * 2, pdfRotti.slice(0, 8).join(" | "));

/* --------------------------------------------------------------- browser */
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--js-flags=--expose-gc"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errori = [];
page.on("console", (m) => m.type() === "error" && errori.push(`${m.text()} ${m.location().url ?? ""}`));
page.on("pageerror", (e) => errori.push(`pageerror: ${e.message}`));
// quanti contesti WebGL crea la pagina
await page.addInitScript(() => {
  window.__contestiGL = 0;
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (tipo, ...a) {
    const c = orig.call(this, tipo, ...a);
    if (c && /webgl/i.test(tipo) && !this.__contato) {
      this.__contato = true;
      window.__contestiGL++;
    }
    return c;
  };
});
await page.goto(`${BASE}/dev/3d`, { waitUntil: "networkidle" });
await page.locator("button", { hasText: "Rifiuta" }).click({ timeout: 2500 }).catch(() => {});
await page.waitForSelector('[data-viewer3d][data-stato="pronto"]', { timeout: 90000 });
const cdp = await ctx.newCDPSession(page);
await cdp.send("Performance.enable");
const heap = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  return metrics.find((m) => m.name === "JSHeapUsedSize").value;
};
const stato = () =>
  page.evaluate(() => {
    const v = document.querySelector("[data-viewer3d]");
    return { stato: v.dataset.stato, prodotto: v.dataset.prodotto, vista: v.dataset.vista, quote: v.dataset.quote, triangoli: Number(v.dataset.triangoli), avvisi: v.dataset.avvisi, info: window.__tl3d.info(), inScena: window.__tl3d.quoteInScena(), canvas: document.querySelectorAll("canvas").length, contesti: window.__contestiGL };
  });
const attendi = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000 });
const apri = async (id) => {
  await page.evaluate((x) => window.__tl3dProva.apri(x), id);
  await attendi((x) => {
    const v = document.querySelector("[data-viewer3d]");
    return v.dataset.stato === "pronto" && (v.dataset.prodotto === x || v.dataset.prodotto === `flangia:${x}`) && Number(v.dataset.triangoli) > 0 && window.__tl3d.info().triangoli === Number(v.dataset.triangoli);
  }, id);
};
const vista = async (v) => {
  await page.locator(`[data-prova-vista="${v}"]`).click();
  await attendi((x) => document.querySelector("[data-viewer3d]").dataset.vista === x, v);
  await page.waitForTimeout(120);
};

// 1 + 2: ogni voce si apre; quote attese in 3D, di fronte e di lato
const nonAperti = [];
const quoteSbagliate = [];
for (const v of voci) {
  try {
    await apri(v.id);
    const attese = M.quoteAttese(v.id);
    for (const nome of ["iso", "fronte", "lato"]) {
      await vista(nome);
      const s = await stato();
      const mancanti = attese[nome].filter((q) => !s.inScena.includes(q));
      if (mancanti.length) quoteSbagliate.push(`${v.id}/${nome}: mancano ${mancanti.join(", ")} (in scena: ${s.inScena.join(" ")})`);
    }
    await vista("iso");
  } catch (e) {
    nonAperti.push(`${v.id}: ${e.message.split("\n")[0]}`);
  }
}
ok(`visore: ${voci.length} voci (ogni famiglia e ogni flangia) si aprono`, nonAperti.length === 0, nonAperti.join(" | "));
ok("quote: i valori in scena sono quelli dei parametri (3D, fronte, lato)", quoteSbagliate.length === 0, quoteSbagliate.slice(0, 6).join(" | "));

// 3: flangia verniciata
const flangiaProva = voci.find((v) => v.tipo === "flangia" && v.id === "UG-39") ?? voci.find((v) => v.tipo === "flangia");
const prodottoProva = voci.find((v) => v.id === "guida-diritta") ?? voci.find((v) => v.tipo === "prodotto");
const catalogo = await page.evaluate(() => window.__tl3dProva.catalogo);
const vernice = catalogo.finiture.find((f) => f.tipo === "verniciatura" && f.zona === "esterno" && /blu/i.test(f.nome)) ?? catalogo.finiture.find((f) => f.tipo === "verniciatura");
const trattamento = catalogo.finiture.find((f) => f.zona === "interno" && f.tipo === "trattamento");
const imposta = async (config) => {
  await page.evaluate((c) => window.__tl3dProva.imposta(c), config);
  await page.waitForTimeout(350);
};
await page.locator("[data-prova-quote]").uncheck();
await apri(prodottoProva.id);
const nudo = (await stato()).info.zone;
await imposta({ ...prodottoProva.config, finitureEsterne: [vernice.id], finitureInterne: [trattamento.id, vernice.id] });
const dipinto = await stato();
const z = Object.fromEntries(dipinto.info.zone.map((x) => [x.nome, x]));
const z0 = Object.fromEntries(nudo.map((x) => [x.nome, x]));
ok(
  "verniciatura: colora solo l'esterno del corpo; faccia frontale = metallo (quello del trattamento, mai vernice); interno = trattamento, mai vernice",
  z.esterno.colore.toLowerCase() === vernice.colore.toLowerCase() && z.esterno.metallo === 0 && z.faccia.colore === z.interno.colore && z.faccia.colore.toLowerCase() !== vernice.colore.toLowerCase() && z.faccia.metallo === 1 && z.interno.metallo === 1 && z.interno.colore.toLowerCase() === (trattamento.colore ?? z0.interno.colore).toLowerCase() && /mai all'interno/.test(dipinto.avvisi),
  `esterno ${z.esterno.colore} · faccia ${z.faccia.colore} · interno ${z.interno.colore} · avviso: ${dipinto.avvisi}`,
);
// pixel: le flange non si verniciano MAI (regola del titolare, 05/12/2026) → una flangia «verniciata» resta
// metallo sia di fronte sia in 3D; la vernice si vede solo sul corpo del pezzo
const eBlu = (r, g, b) => b > r + 40 && b > g + 15;
const campiona = async (file) => {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  let blu = 0;
  let tot = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    tot++;
    if (eBlu(data[i], data[i + 1], data[i + 2])) blu++;
  }
  return blu / tot;
};
// il fotogramma puro del motore (senza i pulsanti della pagina sopra)
const scatto = async (vistaScatto, file, config = flangiaProva.config) => {
  const url = await page.evaluate(([c, v]) => window.__tl3d.scatta(c, { larghezza: 900, altezza: 675, vista: v, quote: false, trasparente: false }), [{ ...config, finitureEsterne: [vernice.id] }, vistaScatto]);
  writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
};
const fFronte = join(TMP, "flangia-verniciata-fronte.png");
const fIso = join(TMP, "flangia-verniciata-3d.png");
await scatto("fronte", fFronte);
await scatto("iso", fIso);
const fPezzo = join(TMP, "pezzo-verniciato-3d.png");
await scatto("iso", fPezzo, prodottoProva.config);
const bluFronte = await campiona(fFronte);
const bluIso = await campiona(fIso);
const bluPezzo = await campiona(fPezzo);
ok("flange mai verniciate: la flangia resta metallo di fronte e in 3D; sul pezzo la vernice colora il corpo", bluFronte < 0.002 && bluIso < 0.002 && bluPezzo > 0.01, `pixel blu: flangia fronte ${(bluFronte * 100).toFixed(2)} % · flangia 3D ${(bluIso * 100).toFixed(2)} % · pezzo 3D ${(bluPezzo * 100).toFixed(2)} %`);

// 5: un solo contesto, render on demand, pixel ratio
await apri(prodottoProva.id);
await page.waitForTimeout(1200);
const fermo1 = (await stato()).info.fotogrammi;
await page.waitForTimeout(2500);
const s5 = await stato();
ok("un solo canvas e un solo contesto WebGL nella pagina", s5.canvas === 1 && s5.contesti === 1, `canvas ${s5.canvas}, contesti ${s5.contesti}`);
ok("render on demand: nessun fotogramma in 2,5 s a scena ferma", s5.info.fotogrammi === fermo1, `fotogrammi ${fermo1} → ${s5.info.fotogrammi}`);
ok("pixel ratio ≤ 2", s5.info.pixelRatio <= 2, `pixel ratio ${s5.info.pixelRatio} con schermo a ${await page.evaluate(() => devicePixelRatio)}`);

// 6: memoria aprendo 20 pezzi di fila (con le quote accese: texture delle etichette comprese)
await page.locator("[data-prova-quote]").check();
const giro = voci.filter((v) => v.tipo === "prodotto");
const misure = [];
for (let i = 0; i < 25; i++) {
  await apri(giro[i % giro.length].id);
  await page.waitForTimeout(60);
  if (i === 4 || i === 24) {
    await apri(prodottoProva.id);
    // i contatori del renderer si aggiornano quando il fotogramma è stato disegnato
    await page.evaluate(() => new Promise((fatto) => requestAnimationFrame(() => requestAnimationFrame(fatto))));
    await page.waitForTimeout(250);
    const s = await stato();
    misure.push({ dopo: i + 1, heapMB: (await heap()) / 1048576, geometrie: s.info.geometrie, texture: s.info.texture, programmi: s.info.programmi, canvas: s.canvas, contesti: s.contesti });
  }
}
const [m5, m25] = misure;
const crescita = m25.heapMB - m5.heapMB;
ok(
  "memoria: 20 pezzi aperti di fila senza perdite (geometrie e texture uguali, memoria JS stabile)",
  m25.geometrie === m5.geometrie && m25.texture === m5.texture && m25.contesti === 1 && crescita < 3,
  `dopo 5 pezzi: ${m5.heapMB.toFixed(1)} MB, ${m5.geometrie} geometrie, ${m5.texture} texture · dopo 25: ${m25.heapMB.toFixed(1)} MB, ${m25.geometrie} geometrie, ${m25.texture} texture · crescita ${crescita.toFixed(2)} MB`,
);

// 7: console
const veri = errori.filter((e) => !/favicon/.test(e));
ok("console: 0 errori", veri.length === 0, veri.slice(0, 5).join(" | "));

// screenshot per la consegna
await page.locator("[data-prova-quote]").check();
await apri("curva-e").catch(() => apri(prodottoProva.id));
await page.waitForTimeout(400);
await page.locator("[data-viewer3d]").screenshot({ path: join(TMP, "visore-con-quote.png") });

await browser.close();
writeFileSync(join(TMP, "report.json"), JSON.stringify({ base: BASE, quando: new Date().toISOString(), esiti, memoria: misure }, null, 2));
const falliti = esiti.filter((e) => !e.passa);
console.log(`\n${esiti.length - falliti.length}/${esiti.length} controlli passati`);
process.exit(falliti.length ? 1 : 0);
