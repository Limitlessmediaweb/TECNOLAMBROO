// Poster «in linea» (data URI) per il primo fotogramma da telefono: il pezzo dell'hero della home e l'immagine
// ferma del configuratore sono gli elementi più grandi del primo schermo (LCP). Scritti dentro l'HTML arrivano
// con la pagina, senza un'altra richiesta, e si disegnano nel primo fotogramma.
//
//   node scripts/poster-in-linea.mjs          → riscrive src/data/poster-hero.ts, poster-config.ts e font-hero.ts
//   node scripts/poster-in-linea.mjs --check  → esce con errore se i due file non sono aggiornati
//
// Da rilanciare dopo scripts/render-home-v5.mjs (che rigenera public/home/hero-pezzo-640.avif e config-pezzo.webp).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const uri = (buf) => `data:image/avif;base64,${buf.toString("base64")}`;
const modulo = (nome, commento, buf) =>
  `// GENERATO da scripts/poster-in-linea.mjs: non modificare a mano.\n/** ${commento} (${(buf.length / 1024).toFixed(1)} KB) */\nexport const ${nome} =\n  "${uri(buf)}";\n`;

// hero: lo stesso file da 640 px già servito ai telefoni
const hero = readFileSync(join(ROOT, "public/home/hero-pezzo-640.avif"));
// configuratore: versione leggera da 720 px dell'immagine ferma (quella da 1400 px resta per gli schermi densi)
const config = await sharp(join(ROOT, "public/home/config-pezzo.webp")).resize({ width: 720 }).avif({ quality: 45, effort: 9 }).toBuffer();

// titolo dell'hero: il carattere (Archivo 800 largo, 8 KB) viaggia dentro l'HTML come il poster. Se arrivava
// in ritardo il titolo andava a capo in modo diverso con il carattere di riserva e tutto l'hero si spostava
// (CLS 0,14-0,16 misurato il 06/12/2026 con PageSpeed e con il carattere ritardato ad arte).
const fontHero = readFileSync(join(ROOT, "src/app/fonts/archivo-800-hero.woff2"));
const moduloFont = `// GENERATO da scripts/poster-in-linea.mjs: non modificare a mano.
/** Carattere del titolo dell'hero (Archivo 800, wdth 116, solo latino), WOFF2 in base64 (${(fontHero.length / 1024).toFixed(1)} KB) */
export const FONT_HERO_BASE64 =
  "${fontHero.toString("base64")}";
`;

const file = [
  ["src/data/font-hero.ts", moduloFont],
  ["src/data/poster-hero.ts", modulo("POSTER_HERO_AVIF_640", "Poster dell'hero della home, AVIF 640 px, in linea", hero)],
  ["src/data/poster-config.ts", modulo("POSTER_CONFIG_AVIF_720", "Immagine ferma del configuratore, AVIF 720 px, in linea", config)],
];
let diversi = 0;
for (const [rel, testo] of file) {
  const p = join(ROOT, rel);
  const attuale = existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : "";
  if (attuale === testo) continue;
  diversi++;
  if (process.argv.includes("--check")) console.error(`Non aggiornato: ${rel} (lancia node scripts/poster-in-linea.mjs)`);
  else {
    writeFileSync(p, testo);
    console.log(`Scritto ${rel} (${(testo.length / 1024).toFixed(1)} KB)`);
  }
}
if (process.argv.includes("--check") && diversi) process.exit(1);
if (!diversi) console.log("Poster in linea già aggiornati.");
