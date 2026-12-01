#!/usr/bin/env node
/**
 * PDF di ogni prodotto e di ogni flangia, generati dagli STESSI modelli del visore 3D (src/3d):
 *   public/download/disegno/{id}.pdf  → viste ortogonali + isometrica, quote, cartiglio
 *   public/download/scheda/{id}.pdf   → scheda tecnica con dati, misure, flange, finiture
 *   public/download/indice.json       → elenco di ciò che è stato generato
 * Solo Node (three + pdf-lib, niente browser): gira in fase di build (`prebuild`) anche su Vercel.
 *
 * Uso: npm run genera:pdf            tutti
 *      npm run genera:pdf -- --svg   anche le anteprime SVG in test-output/3d-pdf/
 *      npm run genera:pdf -- --strict  esce con errore se un pezzo non si genera
 * Un pezzo che non si genera NON ferma la build: viene scritto in console e in indice.json.
 */
import { build } from "esbuild";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const OUT = join(ROOT, "public", "download");
const TMP = join(ROOT, "test-output", "3d-pdf");
const SVG = process.argv.includes("--svg");
const STRICT = process.argv.includes("--strict");
const t0 = Date.now();

mkdirSync(TMP, { recursive: true });
const bundle = join(TMP, "pdf-entry.mjs");
await build({
  entryPoints: [join(ROOT, "scripts", "3d", "pdf-entry.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: bundle,
  alias: { "@": join(ROOT, "src") },
  logLevel: "warning",
});
const M = await import(`${pathToFileURL(bundle).href}?t=${t0}`);

// data del giorno a mezzanotte: due build nello stesso giorno danno gli stessi file
const oggi = new Date();
const data = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate());
const logoPath = join(ROOT, "public", "brand", "tecnolambro-wordmark.png");
// logo rimpicciolito una volta (sta in 50 mm): PDF più leggeri
let logo;
if (existsSync(logoPath)) {
  try {
    const { default: sharp } = await import("sharp");
    logo = new Uint8Array(await sharp(logoPath).resize({ width: 720 }).png({ compressionLevel: 9, palette: true }).toBuffer());
  } catch {
    logo = new Uint8Array(readFileSync(logoPath));
  }
}

for (const cartella of ["disegno", "scheda"]) {
  const dir = join(OUT, cartella);
  mkdirSync(dir, { recursive: true });
  // via i PDF di pezzi che non esistono più
  for (const f of readdirSync(dir)) if (f.endsWith(".pdf")) rmSync(join(dir, f));
}

const voci = M.voci();
const indice = [];
const errori = [];
let peso = 0;
for (const v of voci) {
  const file = M.idFile(v.id);
  const riga = { id: v.id, tipo: v.tipo, nome: v.nome, wr: v.config.wr };
  for (const [cartella, genera, svg] of [
    ["disegno", M.pdfDisegno, M.svgDisegno],
    ["scheda", M.pdfScheda, M.svgScheda],
  ]) {
    try {
      const bytes = await genera(v, { logo, data });
      writeFileSync(join(OUT, cartella, `${file}.pdf`), bytes);
      peso += bytes.length;
      riga[cartella] = `/download/${cartella}/${file}.pdf`;
      if (SVG) writeFileSync(join(TMP, `${cartella}-${file}.svg`), svg(v, data));
    } catch (e) {
      errori.push(`${cartella}/${v.id}: ${e?.message ?? e}`);
      console.error(`✗ ${cartella}/${v.id}: ${e?.stack ?? e}`);
    }
  }
  indice.push(riga);
}
// i due PDF d'insieme di tutte le flange: /download/disegno/flange.pdf e /download/scheda/flange.pdf
if (!voci.some((v) => v.id === M.ID_ELENCO)) {
  try {
    const e = await M.pdfElencoFlange({ logo, data });
    writeFileSync(join(OUT, "disegno", `${M.ID_ELENCO}.pdf`), e.disegno);
    writeFileSync(join(OUT, "scheda", `${M.ID_ELENCO}.pdf`), e.scheda);
    peso += e.disegno.length + e.scheda.length;
    indice.push({ id: M.ID_ELENCO, tipo: "elenco", nome: "Tutte le flange", disegno: `/download/disegno/${M.ID_ELENCO}.pdf`, scheda: `/download/scheda/${M.ID_ELENCO}.pdf`, pagine: e.pagine });
  } catch (e) {
    errori.push(`elenco flange: ${e?.message ?? e}`);
    console.error(`✗ elenco flange: ${e?.stack ?? e}`);
  }
}
const senzaPdf = M.nonDisegnabili();
if (senzaPdf.length) console.log(`flange senza PDF (manca lo spessore o una misura): ${senzaPdf.join(", ")}`);
const giorno = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
writeFileSync(join(OUT, "indice.json"), JSON.stringify({ generato: giorno, voci: indice, flangeSenzaPdf: senzaPdf, errori }, null, 2) + "\n");
console.log(`genera:pdf · ${voci.length} voci (${voci.filter((v) => v.tipo === "prodotto").length} prodotti, ${voci.filter((v) => v.tipo === "flangia").length} flange) · ${indice.length * 2 - errori.length} PDF (compresi i due elenchi «flange») · ${(peso / 1024).toFixed(0)} kB · ${((Date.now() - t0) / 1000).toFixed(1)} s${errori.length ? ` · ${errori.length} ERRORI` : ""}`);
if (errori.length && STRICT) process.exit(1);
