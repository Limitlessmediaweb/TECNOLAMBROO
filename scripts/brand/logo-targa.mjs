#!/usr/bin/env node
/**
 * Logo aziendale per la targhetta bianca di header, menu e footer (components/ui/Header.tsx → Wordmark).
 * Parte da public/brand/logo.png (541×197, l'unico originale che abbiamo), toglie i margini vuoti, lo
 * mette su fondo bianco pieno e lo salva a tre larghezze: 160, 320 e 480 px (AVIF + WebP).
 * 480 px è quasi la misura dell'originale ritagliato: oltre non c'è dettaglio da mostrare.
 *
 *   node scripts/brand/logo-targa.mjs
 */
import sharp from "sharp";
import { statSync } from "node:fs";

const ORIGINE = "public/brand/logo.png";
const LARGHEZZE = [160, 320, 480];

// ritaglio stretto del disegno: l'originale è su fondo trasparente, si lavora su bianco pieno
const pieno = await sharp(ORIGINE).flatten({ background: "#ffffff" }).toBuffer();
const { data: ritaglio, info } = await sharp(pieno).trim({ background: "#ffffff", threshold: 12 }).toBuffer({ resolveWithObject: true });
console.log(`ritaglio: ${info.width}×${info.height} (rapporto ${(info.width / info.height).toFixed(3)})`);

for (const w of LARGHEZZE) {
  const base = sharp(ritaglio).resize({ width: w, kernel: w > info.width ? "cubic" : "lanczos3" }).flatten({ background: "#ffffff" });
  const h = Math.round((w * info.height) / info.width);
  await base.clone().avif({ quality: w >= 480 ? 50 : 56, effort: 9, chromaSubsampling: "4:4:4" }).toFile(`public/brand/logo-targa-${w}.avif`);
  await base.clone().webp({ quality: w >= 480 ? 78 : 82, effort: 6, smartSubsample: true }).toFile(`public/brand/logo-targa-${w}.webp`);
  console.log(`${w}×${h}  avif ${(statSync(`public/brand/logo-targa-${w}.avif`).size / 1024).toFixed(1)} KB · webp ${(statSync(`public/brand/logo-targa-${w}.webp`).size / 1024).toFixed(1)} KB`);
}
