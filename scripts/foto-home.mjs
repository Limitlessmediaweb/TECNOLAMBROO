#!/usr/bin/env node
/**
 * npm run foto:home — foto VERE della home, dagli originali in TECNOLAMBRO_2026\00_MATERIALE (mai immagini AI).
 *  - card delle famiglie di prodotto → public/foto/prodotti-home/<tipo>.webp (1200 × 900, 4:3)
 *  - «Chi siamo» → public/foto/officina/<slot>.webp (1600 × 1200): PhotoSlot le usa al posto delle provvisorie
 * Le famiglie senza una foto vera (guida rigida, transizioni, terminazioni) restano col render 3D del
 * configuratore (public/render/<tipo>.webp, npm run render:home).
 * Uso: npm run foto:home  (MATERIALE=<cartella> per un percorso diverso)
 */
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const M = process.env.MATERIALE ?? "C:/Users/ricca/Desktop/TECNOLAMBRO_2026/00_MATERIALE";
const ARCH = join(M, "01_FOTO_ARCHIVIO_PAPA");
const OGGI = join(M, "02_FOTO_OGGI_21-11");
const OUT = join(process.cwd(), "public", "foto");

/** [file di uscita, originale, posizione del ritaglio] */
const PRODOTTI = [
  ["twistable", join(ARCH, "Foto sito 2", "IMG_2055.JPG"), "attention"], // flessibile twistabile con guaina e flange
  ["seamless", join(ARCH, "Foto sito 2", "Nuova cartella", "IMG_1917.JPG"), "attention"], // flessibili seamless dorate e argentate
  ["bend", join(ARCH, "FOTO PER ARTHUR", "DSCN2001.JPG"), "centre"], // curve rigide E e H verniciate
  ["twist", join(OGGI, "prodotti", "IMG_8184_twist_alluminio.jpg"), "centre"], // twist in alluminio
  ["pressure", join(ARCH, "FOTO PER ARTHUR", "DSCN1997.JPG"), "centre"], // tratto con ingresso di pressurizzazione e valvola
];
const OFFICINA = [
  ["cnc", join(ARCH, "ULTIME 2022", "20211118_170601.jpg"), "attention"], // fresa CNC su stampo in alluminio
  ["montaggio-flange", join(ARCH, "ULTIME 2022", "20220118_174950.jpg"), "attention"], // flessibili con le flange montate
  ["collaudo", join(ARCH, "Fotografie tecno", "DSC00363.JPG"), "attention"], // analizzatore di rete con la guida collegata
];

async function out(dir, name, src, position, w, h, quality) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name}.webp`);
  await sharp(src).rotate().resize(w, h, { fit: "cover", position: position === "attention" ? sharp.strategy.attention : position }).webp({ quality, effort: 6 }).toFile(file);
  console.log(`${file.replace(process.cwd(), ".")}  ${(statSync(file).size / 1024).toFixed(0)} kB`);
}

for (const [n, src, pos] of PRODOTTI) await out(join(OUT, "prodotti-home"), n, src, pos, 1200, 900, 72);
for (const [n, src, pos] of OFFICINA) await out(join(OUT, "officina"), n, src, pos, 1600, 1200, 74);
