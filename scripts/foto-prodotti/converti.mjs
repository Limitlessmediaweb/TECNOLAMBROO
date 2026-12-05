#!/usr/bin/env node
/**
 * FOTO PRODOTTO, passo 3 di 3: dai master PNG di Blender alle immagini del sito.
 *   public/foto-prodotti/_render/<id>-640.avif · <id>-640.webp · <id>-1280.avif · <id>-1280.webp   (4:3)
 *   public/foto-prodotti/_render/inquadrature.json   camera di ogni foto, nelle coordinate del 3D del sito
 * Prima: scripts/foto-prodotti/esporta.mjs (passo 1) e scripts/foto-prodotti/studio.py in Blender (passo 2).
 * Tutto insieme: npm run foto:prodotti
 */
import sharp from "sharp";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const MASTER = join(ROOT, "test-output", "foto-prodotti", "master");
const OUT = join(ROOT, "public", "foto-prodotti", "_render");
const arg = (nome) => {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const solo = arg("--solo")?.split(",").map((s) => s.trim()).filter(Boolean);
const tutte = process.argv.includes("--tutte"); // rifà anche quelle già convertite

/** Larghezze pubblicate (altezza = 3/4) e qualità. */
const TAGLIE = [
  { w: 640, avif: Number(arg("--avif-640") ?? 75), webp: Number(arg("--webp-640") ?? 90) },
  { w: 1280, avif: Number(arg("--avif-1280") ?? 68), webp: Number(arg("--webp-1280") ?? 86) },
];
/**
 * Grana finissima prima di scendere a 8 bit: il fondo è una sfumatura blu notte molto lenta, e senza grana
 * a 8 bit farebbe le «fasce» (banding). Ampiezza in livelli a 8 bit; numeri pseudo-casuali fissi per pezzo,
 * così rilanciando lo script i file escono identici.
 */
const GRANA = Number(arg("--grana") ?? 2);
function casuale(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const semeDi = (testo) => [...testo].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
/** Da 16 a 8 bit con grana triangolare (la stessa sui tre canali: grana di luminanza, non di colore). */
function aOttoBit(dati16, canali, seme) {
  const r = casuale(seme);
  const out = Buffer.alloc(dati16.length);
  for (let i = 0; i < dati16.length; i += canali) {
    const g = (r() - r()) * GRANA;
    for (let k = 0; k < canali; k++) {
      const v = Math.round(dati16[i + k] / 257 + g);
      out[i + k] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return out;
}

if (!existsSync(MASTER)) {
  console.error(`Mancano i master: ${MASTER}. Lancia prima Blender (passo 2).`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });
const master = readdirSync(MASTER).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)).filter((id) => !solo || solo.includes(id));
const t0 = Date.now();
let fatte = 0;
let peso = 0;
const pesi640 = [];
for (const id of master) {
  const src = join(MASTER, `${id}.png`);
  const ultimo = join(OUT, `${id}-1280.webp`);
  if (!tutte && !solo && existsSync(ultimo) && statSync(ultimo).mtimeMs > statSync(src).mtimeMs) continue;
  const base = sharp(src).removeAlpha();
  const meta = await base.metadata();
  for (const t of TAGLIE) {
    const w = Math.min(t.w, meta.width ?? t.w);
    const h = Math.round((w * 3) / 4);
    const { data, info } = await base.clone().resize(w, h, { fit: "cover", kernel: "lanczos3" }).toColourspace("rgb16").raw({ depth: "ushort" }).toBuffer({ resolveWithObject: true });
    const dati16 = new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2);
    const otto = aOttoBit(dati16, info.channels, semeDi(`${id}-${t.w}`));
    const piccolo = () => sharp(otto, { raw: { width: info.width, height: info.height, channels: info.channels } });
    const avif = await piccolo().avif({ quality: t.avif, effort: 7, chromaSubsampling: "4:4:4" }).toBuffer();
    const webp = await piccolo().webp({ quality: t.webp, effort: 6, smartSubsample: true }).toBuffer();
    writeFileSync(join(OUT, `${id}-${t.w}.avif`), avif);
    writeFileSync(join(OUT, `${id}-${t.w}.webp`), webp);
    if (t.w === 640) pesi640.push(avif.length);
  }
  fatte++;
}
// inquadrature: una riga per foto, per far partire il 3D della card dalla stessa vista della foto
const inquadrature = {};
for (const f of readdirSync(MASTER).filter((x) => x.endsWith(".json"))) {
  try {
    const j = JSON.parse(readFileSync(join(MASTER, f), "utf8"));
    if (existsSync(join(OUT, `${j.file}-640.webp`))) inquadrature[j.file] = j.camera;
  } catch {
    // file a metà: si rifarà al prossimo giro
  }
}
writeFileSync(join(OUT, "inquadrature.json"), JSON.stringify(inquadrature));
for (const f of readdirSync(OUT)) peso += statSync(join(OUT, f)).size;
const med = pesi640.length ? pesi640.sort((a, b) => a - b)[Math.floor(pesi640.length / 2)] : 0;
const max = pesi640.length ? pesi640[pesi640.length - 1] : 0;
console.log(`foto-prodotti · converti: ${fatte} foto convertite (${master.length} master) · AVIF 640: mediana ${(med / 1024).toFixed(1)} kB, massimo ${(max / 1024).toFixed(1)} kB · cartella ${(peso / 1048576).toFixed(1)} MB · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
