/**
 * Genera src/data/wr.ts e src/data/flange.ts dai dati letti su apex-pes.com (02/12/2026).
 * Uso: node scripts/dati-apex.mjs <percorso di apex-data.json>
 *
 * Fonte: https://apex-pes.com/assets/wg-data.js (window.WG_DATA, usato dal configuratore pubblico
 * https://apex-pes.com/passive-components/waveguide-configurator/). Solo numeri delle norme, nessun testo
 * o disegno copiato. Dove Apex non dà un valore si prende quello già nel sito (src/data/flanges.ts,
 * documento SPINNER TD-00077) e lo si marca daVerificare; se manca anche lì il dato resta vuoto.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2];
if (!src) throw new Error("manca il percorso di apex-data.json");
const d = JSON.parse(fs.readFileSync(src, "utf8"));

const FONTE_WR = "apex-pes.com, configuratore guide d'onda (wg-data.js, tabella delle misure), letto il 01/12/2026";
const FONTE_FL = "apex-pes.com, configuratore guide d'onda (wg-data.js, tabella delle flange), letto il 01/12/2026";
const wrId = (s) => s.replace(/^WR(\d+)$/, "WR-$1");
const n2 = (x) => (x == null ? null : Math.round(x * 1000) / 1000);

/* ---------------------------------------------------------------- wr.ts */
const wrRows = d.wr.map((w) => {
  return `  { id: ${JSON.stringify(wrId(w.designation))}, iec: ${JSON.stringify(w.iecR)}, wg: ${JSON.stringify(w.wg)}, a: ${n2(w.a_mm)}, b: ${n2(w.b_mm)}, parete: null, fMin: ${w.band_GHz[0]}, fMax: ${w.band_GHz[1]}, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },`;
});
// dalla più alta in frequenza alla più bassa, come nel resto del sito
wrRows.reverse();
fs.writeFileSync(
  path.join(root, "src/data/wr.ts"),
  `import type { Mm } from "./types";

/**
 * Sezioni delle guide rettangolari WR: lato largo a, lato stretto b (interni) e spessore di parete, in mm.
 * FILE GENERATO da scripts/dati-apex.mjs: non modificare a mano, rigenerare.
 *
 * Fonte delle misure: apex-pes.com (il titolare le indica come giuste). La banda è quella consigliata
 * dal loro configuratore. Lo SPESSORE DI PARETE non è pubblicato da Apex: resta null finché l'ufficio
 * tecnico non lo fornisce (vedi DUBBI-A.md). Chi disegna la guida deve gestire il null.
 */
export interface SezioneWR {
  /** "WR-90" */
  id: string;
  /** designazione IEC 60153-2, es. "R100" */
  iec: string;
  /** designazione britannica, es. "WG16" */
  wg: string;
  /** lato largo interno */
  a: Mm;
  /** lato stretto interno */
  b: Mm;
  /** spessore di parete; null = non ancora fornito */
  parete: Mm | null;
  /** banda consigliata in GHz */
  fMin: number;
  fMax: number;
  fonte: string;
  daVerificare?: string[];
}

const FONTE = ${JSON.stringify(FONTE_WR)};

/** ${d.wr.length} misure, da WR-22 a WR-2300. */
export const WR: readonly SezioneWR[] = [
${wrRows.join("\n")}
];

export const WR_BY_ID: ReadonlyMap<string, SezioneWR> = new Map(WR.map((w) => [w.id, w]));
`,
);

/* ----------------------------------------------------- flange.ts */
// quote già nel sito (SPINNER TD-00077): numero di fori e spessore delle CPR
const oldSrc = fs.readFileSync(path.join(root, "src/data/flanges.ts"), "utf8");
function oldHoles(designation, fam) {
  // forme quadrate: 4 fori (TD-00077). Rettangolari IEC/CPR: conteggio del sito per la stessa sigla
  const m = designation.match(/^(UDR|PDR|RDR) (\d+)$/) || designation.match(/^CPR (\d+) ([FG])$/);
  if (!m) return null;
  return m;
}
const STILE = { plain: "piana", "sealing groove": "gola", "choke/sealing groove": "choke" };
const FORMA = (s) => (/two flats/.test(s) ? "tonda-piatti" : /round/.test(s) ? "tonda" : "rettangolare");

// conteggio fori rettangolari come nel sito: (F ? 4 : 2) + 4 + (F && G/F > 1.8 ? 2 : 0)
const holesRect = (E, F, G) => (F ? 4 : 2) + 4 + (F && G / F > 1.8 ? 2 : 0);
// spessori CPR del sito: cpr(<wr>, [A,B,E,F,G,H,hole,C])
const cprC = Object.fromEntries([...oldSrc.matchAll(/cpr\((\d+), \[([^\]]+)\]/g)].map((m) => [m[1], Number(m[2].split(",")[7])]));

const slug = (s) => s.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toUpperCase();
const ids = new Set();
const rows = [];
for (const f of d.flanges) {
  let id = slug(f.designation);
  while (ids.has(id)) id += "X";
  ids.add(id);
  const dv = [];
  const forma = FORMA(f.shape);
  const q = f.holePattern_mm ?? {};
  let spessore = f.thicknessC_mm;
  const cpr = f.designation.match(/^CPR (\d+) [FG]$/);
  if (spessore == null && cpr && cprC[cpr[1]]) {
    spessore = cprC[cpr[1]];
    dv.push("spessore: non dato da Apex, preso dal sito (MIL equivalente, SPINNER TD-00077)");
  } else if (spessore == null) {
    spessore = 0;
    dv.push("spessore: non pubblicato (0 = mancante, flangia esclusa dal configuratore)");
  }
  // diametro dei fori: Ø in mm, oppure filettatura UNC → diametro nominale della vite
  let diametro = null;
  let filetto = null;
  if (f.holeI && /^Ø/.test(f.holeI)) diametro = Number(f.holeI.replace(/[^0-9.]/g, ""));
  else if (f.holeI) {
    filetto = f.holeI;
    const inch = Number(f.holeI.split("-")[0]);
    if (Number.isFinite(inch)) diametro = Math.round(inch * 25.4 * 100) / 100;
  }
  // numero di fori: non pubblicato da Apex
  let n = null;
  if (forma === "rettangolare" && f.faceA_mm === f.faceB_mm && q.E != null) n = 4; // quadrate (TD-00077: 4 fori)
  else if (forma === "rettangolare" && q.E != null && q.G != null && q.H != null) n = holesRect(q.E, q.F, q.G);
  if (n != null) dv.push("numero di fori: non pubblicato da Apex, ricavato dallo schema del sito (SPINNER TD-00077)");
  else dv.push("numero di fori: non pubblicato");
  if (diametro == null) dv.push("diametro dei fori: non pubblicato");
  // interasse: le quote E/F di Apex coincidono con i SEMI-interassi del documento SPINNER (es. UBR 100: 16,26 / 15,49)
  const fori = [];
  if (n != null && diametro != null && q.E != null) {
    if (f.faceA_mm === f.faceB_mm) fori.push({ n, diametro, interasse: n2(2 * q.E) });
    else fori.push({ n, diametro, interasse: n2(2 * q.E) });
  }
  if (q.E != null) dv.push("interasse = 2 × E (le quote E/F/G/H sono semi-interassi, come in SPINNER TD-00077)");
  const quadrata = forma === "rettangolare" && f.faceA_mm === f.faceB_mm;
  const o = {
    id,
    nome: f.designation,
    standard: f.standard,
    perWR: [wrId(f.fitsWR)],
    ...(forma.startsWith("tonda") ? { diametroEsterno: f.faceA_mm } : { lato: f.faceA_mm }),
    spessore,
    fori,
    note: [STILE[f.style] ?? f.style, quadrata ? "quadrata" : forma].join(", "),
    fonte: "FONTE",
    daVerificare: dv,
    // campi in più (FlangiaDati): forma e quote complete
    stile: STILE[f.style] ?? "piana",
    forma: quadrata ? "quadrata" : forma,
    latoB: forma.startsWith("tonda") ? null : f.faceB_mm,
    quote: { E: q.E ?? null, F: q.F ?? null, G: q.G ?? null, H: q.H ?? null },
    filetto,
    famigliaNorma: f.family,
  };
  rows.push(`  ${JSON.stringify(o).replace('"fonte":"FONTE"', '"fonte":FONTE')},`);
}
fs.writeFileSync(
  path.join(root, "src/data/flange.ts"),
  `import type { Flangia, Mm } from "./types";

/**
 * Flange per guide rettangolari, una riga per sigla e misura. FILE GENERATO da scripts/dati-apex.mjs.
 *
 * Fonte: apex-pes.com (norme IEC 60154-2, EIA, MIL-DTL-3922). Apex non pubblica il numero di fori:
 * per le forme note si usa lo schema già nel sito (documento SPINNER TD-00077), segnato in daVerificare.
 * Le quote E/F/G/H sono SEMI-interassi (centro flangia → foro): E e F sui lati della guida, G e H sui
 * lati lunghi/corti delle rettangolari (stesse lettere di SPINNER TD-00077, vedi src/data/flanges.ts).
 *
 * Regola del contratto comune: la verniciatura e il colore vanno SOLO sull'esterno della flangia,
 * MAI all'interno, MAI sulla faccia frontale di accoppiamento.
 */
export interface FlangiaDati extends Flangia {
  stile: "piana" | "gola" | "choke";
  forma: "quadrata" | "rettangolare" | "tonda" | "tonda-piatti";
  /** rettangolari: lato lungo (lato = lato corto); tonde con piatti: misura sui piatti */
  latoB: Mm | null;
  /** semi-interassi dei fori, mm */
  quote: { E: Mm | null; F: Mm | null; G: Mm | null; H: Mm | null };
  /** fori filettati: filettatura come da norma (diametro = nominale della vite) */
  filetto: string | null;
  /** gruppo di norma (UBR, PDR, CPR-G, MIL-DTL-3922/53, …) */
  famigliaNorma: string;
}

const FONTE = ${JSON.stringify(FONTE_FL)};

export const FLANGE: readonly FlangiaDati[] = [
${rows.join("\n")}
];

/** Una flangia si propone solo se ha lo spessore (le altre restano nei dati, da verificare). */
export const flangiaUsabile = (f: FlangiaDati): boolean => f.spessore > 0;
`,
);
console.log(`wr: ${d.wr.length}, flange: ${rows.length}`);
