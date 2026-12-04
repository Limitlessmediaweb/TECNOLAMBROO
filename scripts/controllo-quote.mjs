#!/usr/bin/env node
/**
 * Controllo «nessuna quota sul sito» (decisione del titolare, 05/12/2026).
 *   BASE=http://localhost:3160 node scripts/controllo-quote.mjs [--veloce]
 *
 * Cerca misure in mm / pollici, diametri (Ø), sezioni «numero × numero» e nomi di terzi in:
 *   1. tutte le pagine della sitemap (tutte le lingue indicizzate, tutte le schede flangia) più le pagine
 *      fuori sitemap (configuratore, richiesta, legali) nelle 5 lingue → testo dell'HTML del server;
 *   2. tutti i PDF dentro public/ (testo estratto con pdfjs);
 *   3. il configuratore dal vivo (Chromium): testo a schermo dopo ogni scelta di prodotto, quote nel 3D
 *      (window.__tl3d.quoteInScena) e datasheet PDF scaricato.
 * Unica eccezione ammessa: i valori che il CLIENTE scrive nel configuratore (lunghezza, gambe,
 * spostamento, spessore dello spessore tra flange), anche quando tornano nel riepilogo.
 * Esce con codice 1 se trova qualcosa. `--veloce` salta il punto 3 e prende solo 30 schede flangia.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";

const BASE = (process.env.BASE ?? "http://localhost:3160").replace(/\/$/, "");
const VELOCE = process.argv.includes("--veloce");
const ROOT = process.cwd();
const OUT = join(ROOT, "test-output", "controllo-quote");
mkdirSync(OUT, { recursive: true });

const NUM = String.raw`\d+(?:[.,]\d+)?`;
const REGOLE = [
  ["misura in mm/cm", new RegExp(String.raw`(?<![\w/])${NUM}\s?(?:mm|cm|µm|μm)\b`, "i")],
  ["diametro", /Ø\s?\d/],
  ["numero × numero", new RegExp(String.raw`(?<![\w.,])${NUM}\s?[×xX]\s?${NUM}(?![\w])(?!\s?(?:px|dpi))`)],
  ["pollici", new RegExp(String.raw`${NUM}\s?(?:″|inch(?:es)?\b|pollic[ei]\b|Zoll\b|pulgadas?\b|英寸)`, "i")],
  ["nome di terzi", /\b(?:apex|spinner|flexiguide)\b/i],
];
/** righe ammesse: valori scritti dal cliente nel configuratore */
const CLIENTE = /(lunghezza|gamba|spostamento|spessore|richiest|length|leg\b|offset|thickness|requested|longitud|tramo|desplazamiento|espesor|solicitad|länge|schenkel|versatz|dicke|gewünscht|长度|边长|偏移|厚度|要求)/i;

const trovati = [];
const segna = (dove, riga, ammettiCliente = false) => {
  const t = riga.replace(/\s+/g, " ").trim();
  if (!t) return;
  for (const [nome, re] of REGOLE) {
    const m = t.match(re);
    if (!m) continue;
    if (ammettiCliente && nome !== "nome di terzi" && CLIENTE.test(t)) continue;
    const i = Math.max(0, m.index - 50);
    trovati.push({ dove, regola: nome, testo: t.slice(i, m.index + m[0].length + 50) });
  }
};

const testoDi = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, "\n")
    .replace(/<style[\s\S]*?<\/style>/gi, "\n")
    .replace(/<svg[\s\S]*?<\/svg>/gi, (s) => s.replace(/<(?!\/?(?:text|tspan|title|desc)\b)[^>]+>/gi, "\n"))
    .replace(/<(?:br|\/p|\/div|\/li|\/td|\/th|\/dd|\/dt|\/h\d|\/tr|\/section|\/text)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&times;/g, "×");

/* ------------------------------------------------------------------ 1. pagine */
const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const origine = sitemap.match(/<loc>(https?:\/\/[^/<]+)/)?.[1] ?? BASE;
let percorsi = [...new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(origine, "") || "/"))];
const LINGUE = ["", "/en", "/es", "/de", "/zh"];
const EXTRA = ["/configuratore", "/shop/richiesta", "/privacy", "/cookie", "/termini", "/flange", "/prodotti", "/su-misura", "/azienda", "/contatti", "/"];
// le pagine fuori sitemap: si seguono i link hreflang della pagina italiana per avere l'indirizzo tradotto
const extra = new Set();
for (const p of EXTRA) {
  extra.add(p);
  try {
    const html = await (await fetch(BASE + p)).text();
    for (const m of html.matchAll(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/g)) extra.add(m[1].replace(/^https?:\/\/[^/]+/, "") || "/");
  } catch {
    /* si vede sotto come pagina non raggiunta */
  }
}
percorsi = [...new Set([...percorsi, ...extra])];
if (VELOCE) {
  const flange = percorsi.filter((p) => /\/flange\/|\/flanges\/|\/bridas\/|\/flansche\//.test(p));
  const tieni = new Set(flange.filter((_, i) => i % Math.ceil(flange.length / 30) === 0));
  percorsi = percorsi.filter((p) => !flange.includes(p) || tieni.has(p));
}
let pagineOk = 0;
const nonRaggiunte = [];
const coda = [...percorsi];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let p = coda.shift(); p !== undefined; p = coda.shift()) {
      try {
        const r = await fetch(BASE + p, { redirect: "follow" });
        if (!r.ok) {
          nonRaggiunte.push(`${r.status} ${p}`);
          continue;
        }
        const righe = testoDi(await r.text()).split("\n");
        for (const riga of righe) segna(`pagina ${p}`, riga);
        pagineOk++;
      } catch (e) {
        nonRaggiunte.push(`ERR ${p} ${e?.message ?? e}`);
      }
    }
  }),
);
console.log(`1. pagine controllate: ${pagineOk} (lingue: ${LINGUE.length}) · non raggiunte: ${nonRaggiunte.length}`);
for (const n of nonRaggiunte.slice(0, 10)) console.log("   ", n);

/* ------------------------------------------------------------------ 2. PDF in public/ */
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
async function testoPdf(dati) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(dati), useSystemFonts: true, verbosity: 0 }).promise;
  const righe = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    // una riga per ogni gruppo di testi alla stessa altezza
    const perY = new Map();
    for (const it of c.items) {
      if (!("str" in it)) continue;
      const y = Math.round(it.transform[5]);
      perY.set(y, `${perY.get(y) ?? ""} ${it.str}`);
    }
    righe.push(...perY.values());
  }
  await (doc.destroy?.() ?? doc.loadingTask?.destroy?.());
  return righe;
}
const elencaPdf = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? elencaPdf(join(dir, f)) : f.toLowerCase().endsWith(".pdf") ? [join(dir, f)] : []));
const pdf = elencaPdf(join(ROOT, "public"));
let pdfOk = 0;
for (const f of pdf) {
  const nome = relative(ROOT, f).replace(/\\/g, "/");
  // certificati ISO: documenti dell'ente di certificazione, non nostri disegni (solo nomi di terzi esclusi dal controllo)
  const certificato = /certificazioni\//.test(nome);
  try {
    for (const riga of await testoPdf(readFileSync(f))) if (!certificato) segna(`PDF ${nome}`, riga);
    pdfOk++;
  } catch (e) {
    trovati.push({ dove: `PDF ${nome}`, regola: "PDF illeggibile", testo: String(e?.message ?? e) });
  }
}
console.log(`2. PDF in public/ controllati: ${pdfOk} di ${pdf.length}`);

/* ------------------------------------------------------------------ 3. configuratore dal vivo */
if (!VELOCE) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("tl-consent", JSON.stringify({ v: 1, stats: false, at: new Date().toISOString() }));
    } catch {}
  });
  const page = await ctx.newPage();
  const leggi = async (dove) => {
    const testo = await page.evaluate(() => document.body.innerText);
    for (const riga of testo.split("\n")) segna(dove, riga, true);
    const quote3d = await page.evaluate(() => window.__tl3d?.quoteInScena?.() ?? []);
    if (quote3d.length) trovati.push({ dove, regola: "quote nel 3D", testo: quote3d.join(" · ") });
  };
  let stati = 0;
  let datasheet = 0;
  // un giro per ogni prodotto del configuratore (?p=<id>) e per alcune misure, anche grandi
  const PRODOTTI = ["tipo=tratto&wr=90", "tipo=curva&piano=E&wr=187", "tipo=curva&piano=H&wr=22", "tipo=twist&wr=137", "tipo=twistabile&wr=90&l=600&f1=UBR100&f2=PBR100&fin=argentata", "tipo=seamless&wr=62", "tipo=disassato&wr=42", "tipo=transizione&wr=112&wr2=90", "tipo=terminazione&wr=229", "tipo=pressurizzatore&wr=90", "tipo=spessore&wr=90", "tipo=disegno"];
  for (const p of PRODOTTI) {
    await page.goto(`${BASE}/configuratore?${p}`, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    await leggi(`configuratore ?${p}`);
    stati++;
    // apre tutti i passi/pannelli chiusi che trova e rilegge
    for (const b of await page.$$('main [aria-expanded="false"], main summary')) await b.click({ timeout: 800 }).catch(() => {});
    await page.waitForTimeout(600);
    await leggi(`configuratore ?${p} (pannelli aperti)`);
    stati++;
    // datasheet PDF, se c'è il bottone
    const scarica = await page.$('[data-track="datasheet_download"], [data-datasheet], button:has-text("PDF"), a:has-text("PDF")');
    if (scarica) {
      const attesa = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
      await scarica.click({ timeout: 2000 }).catch(() => {});
      const d = await attesa;
      if (d) {
        const file = join(OUT, `datasheet-${p.replace(/[^a-z0-9]+/gi, "-")}.pdf`);
        await d.saveAs(file);
        for (const riga of await testoPdf(readFileSync(file))) segna(`datasheet del configuratore (${p})`, riga, true);
        datasheet++;
      }
    }
  }
  for (const wr of ["650", "430", "2300", "28"]) {
    await page.goto(`${BASE}/configuratore?tipo=tratto&wr=${wr}`, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    await leggi(`configuratore dritto WR-${wr}`);
    stati++;
  }
  // telefono
  const tel = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  const pt = await tel.newPage();
  await pt.goto(`${BASE}/configuratore?tipo=twistabile&wr=90`, { waitUntil: "load" });
  await pt.waitForTimeout(2500);
  for (const riga of (await pt.evaluate(() => document.body.innerText)).split("\n")) segna("configuratore (telefono)", riga, true);
  stati++;
  await browser.close();
  console.log(`3. configuratore: ${stati} stati letti · datasheet PDF scaricati e controllati: ${datasheet}`);
}

/* ------------------------------------------------------------------ esito */
const unici = [...new Map(trovati.map((t) => [`${t.dove}|${t.regola}|${t.testo}`, t])).values()];
writeFileSync(join(OUT, "esito.json"), JSON.stringify({ base: BASE, pagine: pagineOk, pdf: pdfOk, nonRaggiunte, trovati: unici }, null, 2));
if (unici.length) {
  console.error(`\n✗ ${unici.length} punti con quote o nomi di terzi:`);
  for (const t of unici.slice(0, 60)) console.error(`  [${t.regola}] ${t.dove}: …${t.testo}…`);
  if (unici.length > 60) console.error(`  … e altri ${unici.length - 60} (test-output/controllo-quote/esito.json)`);
  process.exit(1);
}
if (nonRaggiunte.length) {
  console.error(`\n✗ ${nonRaggiunte.length} pagine non raggiunte`);
  process.exit(1);
}
console.log("\n✓ nessuna quota e nessun nome di terzi in pagine, PDF e configuratore");
