import "server-only";
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { idFile } from "@/3d/percorsi";

/**
 * FOTO DELLE CARD (prodotti e flange). Solo lato server: legge public/foto-prodotti/ al momento della build.
 *
 *   public/foto-prodotti/<famiglia>/   foto VERE dei pezzi (le mette Riccardo, vedi LEGGIMI.txt in quella cartella)
 *   public/foto-prodotti/flange/       foto VERE delle flange, col nome della sigla (UBR-100.jpg)
 *   public/foto-prodotti/_render/      «foto» da catalogo rese in Blender dal modello 3D del sito
 *                                      (npm run foto:prodotti): <id>-640.avif|webp e <id>-1280.avif|webp, 4:3
 *
 * Regola: se c'è una foto vera vince lei, altrimenti il render, altrimenti null (la card resta com'è oggi).
 * Le cartelle si leggono una volta sola per processo.
 */
export type FotoCard = {
  /** foto vera: il file così com'è (da passare a next/image); render: la versione 640 px in WebP */
  src: string;
  /** true = fotografia vera, false = render dal modello 3D */
  vera: boolean;
  /** solo per i render: srcset pronti per <picture> (640w e 1280w) */
  srcset?: { avif: string; webp: string };
  w: number;
  h: number;
};

/** Camera con cui è stato fatto il render, nelle coordinate del 3D del sito (mm, Y in alto): per far partire il 3D della card dalla stessa vista. */
export type InquadraturaFoto = { posizione: [number, number, number]; bersaglio: [number, number, number]; fovVerticale: number; distanza: number };

const BASE = "foto-prodotti";
const CARTELLA = join(process.cwd(), "public", BASE);
const IMMAGINE = /\.(jpe?g|png|webp|avif)$/i;
const CARTELLA_FLANGE = "flange";
const CARTELLA_RENDER = "_render";

type FileFoto = { file: string; chiave: string };
const cartelle = new Map<string, FileFoto[]>();
const misure = new Map<string, { w: number; h: number }>();
let render: Set<string> | undefined;
let inquadrature: Record<string, InquadraturaFoto> | undefined;

const chiave = (nome: string) => nome.replace(/\.[^.]+$/, "").trim().toLowerCase();
/** nome sicuro di cartella: niente risalite, niente barre */
const sicuro = (nome: string) => nome.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^\.+/, "");

/** Immagini di una sottocartella, in ordine alfabetico (una lettura sola per processo). */
function immagini(cartella: string): FileFoto[] {
  const nota = cartelle.get(cartella);
  if (nota) return nota;
  const abs = join(CARTELLA, cartella);
  let lista: FileFoto[] = [];
  try {
    if (existsSync(abs)) {
      lista = readdirSync(abs)
        .filter((f) => IMMAGINE.test(f) && !f.startsWith("."))
        .sort((a, b) => a.localeCompare(b, "it", { sensitivity: "base", numeric: true }))
        .map((f) => ({ file: f, chiave: chiave(f) }));
    }
  } catch {
    lista = [];
  }
  cartelle.set(cartella, lista);
  return lista;
}

/** Id (nome file) dei pezzi che hanno un render completo in _render. */
function renderFatti(): Set<string> {
  if (render) return render;
  const visti = new Set<string>();
  try {
    const abs = join(CARTELLA, CARTELLA_RENDER);
    const file = existsSync(abs) ? new Set(readdirSync(abs)) : new Set<string>();
    for (const f of file) {
      if (!f.endsWith("-640.webp")) continue;
      const id = f.slice(0, -"-640.webp".length);
      if (file.has(`${id}-640.avif`) && file.has(`${id}-1280.webp`) && file.has(`${id}-1280.avif`)) visti.add(id);
    }
  } catch {
    // cartella assente: nessun render
  }
  render = visti;
  return visti;
}

/** Larghezza e altezza di JPEG, PNG, WebP e AVIF lette dall'intestazione del file (senza librerie). */
function misuraImmagine(abs: string): { w: number; h: number } | null {
  try {
    const fd = openSync(abs, "r");
    const b = Buffer.alloc(1024 * 1024);
    let n = 0;
    try {
      n = readSync(fd, b, 0, b.length, 0);
    } finally {
      closeSync(fd);
    }
    if (n < 30) return null;
    // PNG
    if (b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG") return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    // JPEG: si scorrono i segmenti fino al primo SOF; l'orientamento EXIF 5-8 scambia i lati
    if (b[0] === 0xff && b[1] === 0xd8) {
      let ruotata = false;
      let i = 2;
      while (i + 9 < n) {
        if (b[i] !== 0xff) {
          i++;
          continue;
        }
        const m = b[i + 1];
        if (m === 0xff) {
          i++;
          continue;
        }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
          i += 2;
          continue;
        }
        const lung = b.readUInt16BE(i + 2);
        if (m === 0xe1 && b.toString("latin1", i + 4, i + 8) === "Exif") {
          const t = i + 10;
          const le = b.toString("latin1", t, t + 2) === "II";
          const u16 = (o: number) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
          const u32 = (o: number) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
          const ifd = t + u32(t + 4);
          if (ifd + 2 < n) {
            const voci = u16(ifd);
            for (let k = 0; k < voci && ifd + 2 + k * 12 + 12 <= n; k++) {
              const o = ifd + 2 + k * 12;
              if (u16(o) === 0x0112) ruotata = u16(o + 8) >= 5;
            }
          }
        }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          const h = b.readUInt16BE(i + 5);
          const w = b.readUInt16BE(i + 7);
          return ruotata ? { w: h, h: w } : { w, h };
        }
        i += 2 + lung;
      }
      return null;
    }
    // WebP
    if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
      const tipo = b.toString("latin1", 12, 16);
      if (tipo === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (tipo === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
      if (tipo === "VP8L") {
        const v = b.readUInt32LE(21);
        return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) };
      }
      return null;
    }
    // AVIF / HEIF: la scatola «ispe» porta larghezza e altezza
    if (b.toString("latin1", 4, 8) === "ftyp") {
      const i = b.indexOf("ispe", 0, "latin1");
      if (i > 0 && i + 16 <= n) return { w: b.readUInt32BE(i + 8), h: b.readUInt32BE(i + 12) };
    }
    return null;
  } catch {
    return null;
  }
}

function fotoVera(cartella: string, file: string): FotoCard {
  const rel = `${cartella}/${file}`;
  let m = misure.get(rel);
  if (!m) {
    const letta = misuraImmagine(join(CARTELLA, cartella, file));
    // misura non leggibile: si assume il formato consigliato (4:3)
    m = letta && letta.w > 0 && letta.h > 0 ? letta : { w: 1600, h: 1200 };
    misure.set(rel, m);
  }
  return { src: `/${BASE}/${cartella}/${encodeURIComponent(file)}`, vera: true, w: m.w, h: m.h };
}

function fotoRender(id: string): FotoCard | null {
  const f = idFile(id);
  if (!renderFatti().has(f)) return null;
  const p = `/${BASE}/${CARTELLA_RENDER}/${f}`;
  return {
    src: `${p}-640.webp`,
    vera: false,
    srcset: { avif: `${p}-640.avif 640w, ${p}-1280.avif 1280w`, webp: `${p}-640.webp 640w, ${p}-1280.webp 1280w` },
    w: 640,
    h: 480,
  };
}

/**
 * Foto della card di un prodotto. Nell'ordine:
 *  1. public/foto-prodotti/<famiglia>/<id>.jpg|png|webp|avif  (foto vera di QUEL pezzo, es. curva-e.jpg)
 *  2. la prima immagine in ordine alfabetico di public/foto-prodotti/<famiglia>/ che non porta il nome di un
 *     altro pezzo (foto vera della famiglia)
 *  3. il render in public/foto-prodotti/_render/
 *  4. null
 */
export function fotoProdotto(id: string, famiglia: string): FotoCard | null {
  const cartella = sicuro(famiglia);
  if (cartella && cartella !== CARTELLA_RENDER && cartella !== CARTELLA_FLANGE) {
    const lista = immagini(cartella);
    if (lista.length) {
      const mia = chiave(idFile(id));
      const esatta = lista.find((x) => x.chiave === mia);
      if (esatta) return fotoVera(cartella, esatta.file);
      // un file col nome di un ALTRO pezzo vale solo per quel pezzo: non è la foto della famiglia
      const altri = new Set([...renderFatti()].map((x) => x.toLowerCase()));
      const diFamiglia = lista.find((x) => !altri.has(x.chiave));
      if (diFamiglia) return fotoVera(cartella, diFamiglia.file);
    }
  }
  return fotoRender(id);
}

/** Foto della card di una flangia: public/foto-prodotti/flange/<SIGLA>.jpg (es. UBR-100.jpg), altrimenti il render, altrimenti null. */
export function fotoFlangia(id: string): FotoCard | null {
  const sigla = id.replace(/^flangia:/i, "");
  const mia = chiave(idFile(sigla));
  const vera = immagini(CARTELLA_FLANGE).find((x) => x.chiave === mia);
  if (vera) return fotoVera(CARTELLA_FLANGE, vera.file);
  return fotoRender(sigla);
}

/** Inquadratura del render di un pezzo o di una flangia (null se il render non c'è). Non vale per le foto vere. */
export function inquadraturaFoto(id: string): InquadraturaFoto | null {
  if (!inquadrature) {
    try {
      inquadrature = JSON.parse(readFileSync(join(CARTELLA, CARTELLA_RENDER, "inquadrature.json"), "utf8")) as Record<string, InquadraturaFoto>;
    } catch {
      inquadrature = {};
    }
  }
  return inquadrature[idFile(id.replace(/^flangia:/i, ""))] ?? null;
}
