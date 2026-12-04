#!/usr/bin/env node
/**
 * PDF delle 37 flange rifatte dai nostri disegni, nel nuovo stile Tecnolambro (02/12/2026):
 *   public/download/disegno/{id}.pdf  → disegno tecnico A4 orizzontale (vista frontale, sezione A-A, 3D, cartiglio)
 *   public/download/scheda/{id}.pdf   → scheda tecnica A4 verticale (render, dati IT/EN, preventivo con QR)
 *   public/dev/anteprime-pdf/*.webp   → anteprima della prima pagina (solo anteprime, per /dev/confronto)
 *   public/download/indice.json
 * Le flange con dubbi aperti (src/3d/verificati.ts) NON vengono pubblicate in produzione: i loro PDF si
 * generano solo nelle anteprime, per il confronto. Prodotti e altre flange: nessun PDF.
 * NON gira più in prebuild e non pubblica niente: uso interno. I render 3D sono in src/3d/disegno/render (npm run genera:render-pdf).
 *
 * Uso: npm run genera:pdf [-- --strict]
 */
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import QRCode from "qrcode";

const ROOT = process.cwd();
// Decisione del titolare (05/12/2026): sul sito NON si scarica nessun disegno o scheda con le quote.
// Questi PDF restano uno strumento INTERNO (controllo dei nostri disegni): escono in test-output/, mai in public/.
const OUT = join(ROOT, "test-output", "pdf-interni");
const PREV = join(ROOT, "test-output", "pdf-interni", "anteprime");
const TMP = join(ROOT, "test-output", "3d-pdf");
const STRICT = process.argv.includes("--strict");
const PRODUZIONE = process.env.VERCEL_ENV === "production";
const t0 = Date.now();

mkdirSync(TMP, { recursive: true });
const bundle = join(TMP, "pdf-entry.mjs");
await build({ entryPoints: [join(ROOT, "scripts", "3d", "pdf-entry.ts")], bundle: true, platform: "node", format: "esm", outfile: bundle, alias: { "@": join(ROOT, "src") }, logLevel: "warning" });
const M = await import(`${pathToFileURL(bundle).href}?t=${t0}`);

const oggi = new Date();
const data = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  sharp = null;
}
const logoPath = join(ROOT, "public", "brand", "tecnolambro-wordmark.png");
let logo;
if (existsSync(logoPath)) logo = sharp ? new Uint8Array(await sharp(logoPath).resize({ width: 900 }).png({ compressionLevel: 9, palette: true }).toBuffer()) : new Uint8Array(readFileSync(logoPath));
const nomiEn = JSON.parse(readFileSync(join(ROOT, "messages", "en.json"), "utf8")).cfg?.finiture ?? {};

for (const dir of [join(OUT, "disegno"), join(OUT, "scheda"), PREV]) {
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/\.(pdf|webp)$/.test(f)) rmSync(join(dir, f));
}

const verificate = new Set(M.FLANGE_VERIFICATE);
const indice = [];
const errori = [];
let peso = 0;
let max = 0;
for (const id of M.ids()) {
  const pubblica = verificate.has(id);
  if (PRODUZIONE && !pubblica) continue;
  try {
    const renderPath = join(ROOT, "src", "3d", "disegno", "render", `${id}.jpg`);
    const render = existsSync(renderPath) ? new Uint8Array(readFileSync(renderPath)) : undefined;
    const qr = QRCode.create(M.urlPezzo(id, nomiEn), { errorCorrectionLevel: "M" }).modules;
    const matrice = Array.from({ length: qr.size }, (_, r) => Array.from({ length: qr.size }, (_, c) => Boolean(qr.data[r * qr.size + c])));
    const r = await M.pdfFlangia(id, { data, img: { logo, render }, qr: matrice, nomiEn });
    const file = M.idFile(id);
    writeFileSync(join(OUT, "disegno", `${file}.pdf`), r.disegno);
    writeFileSync(join(OUT, "scheda", `${file}.pdf`), r.scheda);
    peso += r.disegno.length + r.scheda.length;
    max = Math.max(max, r.disegno.length, r.scheda.length);
    if (sharp && !PRODUZIONE) {
      const img = { logo: logo && `data:image/png;base64,${Buffer.from(logo).toString("base64")}`, render: render && `data:image/jpeg;base64,${Buffer.from(render).toString("base64")}` };
      for (const [nome, svg] of [["disegno", r.svgDisegno(img)], ["scheda", r.svgScheda(img)]]) {
        await sharp(Buffer.from(svg), { density: 96 }).resize({ width: 900 }).flatten({ background: "#ffffff" }).webp({ quality: 78 }).toFile(join(PREV, `${nome}-${file}.webp`));
      }
    }
    indice.push({ id, pubblica, dubbio: M.DUBBI_APERTI[id] ?? null, disegno: `/download/disegno/${file}.pdf`, scheda: `/download/scheda/${file}.pdf`, kB: [Math.round(r.disegno.length / 1024), Math.round(r.scheda.length / 1024)] });
  } catch (e) {
    errori.push(`${id}: ${e?.message ?? e}`);
    console.error(`✗ ${id}: ${e?.stack ?? e}`);
  }
}
const giorno = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
writeFileSync(join(OUT, "indice.json"), JSON.stringify({ generato: giorno, voci: indice, errori }, null, 2) + "\n");
console.log(`genera:pdf · ${indice.length} flange (${indice.filter((v) => v.pubblica).length} pubblicate) · ${indice.length * 2} PDF · ${(peso / 1024).toFixed(0)} kB · il più grande ${(max / 1024).toFixed(0)} kB · ${((Date.now() - t0) / 1000).toFixed(1)} s${errori.length ? ` · ${errori.length} ERRORI` : ""}`);
if (max > 500 * 1024) console.error("ATTENZIONE: un PDF supera 500 kB");
if (errori.length && STRICT) process.exit(1);
