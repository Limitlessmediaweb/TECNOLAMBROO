/**
 * Tavole dei PDF come elenco di primitive (linee, testi, rettangoli) in millimetri, origine in alto a
 * sinistra. Due tavole per ogni pezzo e ogni flangia:
 *  - DISEGNO (A4 orizzontale): viste ortogonali fronte, lato, alto + isometrica, quote, cartiglio;
 *  - SCHEDA TECNICA (A4 verticale): dati, misure, flange compatibili, finiture, piccola isometrica.
 * La geometria è quella del visore 3D (modello.ts), proiettata da proiezione.ts.
 */
import type { Configurazione, Flangia } from "@/data/types";
import { configurazioneFlangia, finituraDi, flangePer, flangiaDi, flangiaDisegnabile, prodottoDi, sezioneDi } from "../dati";
import { schemaFlangia, type SchemaFlangia } from "../geometria/flangia";
import { disegnoDi } from "../disegni-interni";
import { costruisciModello, liberaModello } from "../modello";
import { famigliaDi, fmt, Parametri } from "../parametri";
import { disegnaQuota } from "../quote";
import { PREFISSO_FLANGIA, type Catalogo, type Modello, type Vista } from "../tipi";
import { baseVista, nelPiano, proietta, type Segmento2 } from "./proiezione";

export type Primitiva =
  | { t: "linea"; x1: number; y1: number; x2: number; y2: number; spessore: number; colore: string }
  | { t: "rett"; x: number; y: number; w: number; h: number; riempi?: string; bordo?: string; spessore?: number }
  | { t: "testo"; x: number; y: number; testo: string; corpo: number; colore: string; grassetto?: boolean; allinea?: "sx" | "centro" | "dx"; sfondo?: boolean; larghezzaMax?: number }
  | { t: "logo"; x: number; y: number; w: number; h: number };

export interface Tavola {
  larghezza: number;
  altezza: number;
  titolo: string;
  primitive: Primitiva[];
}

export interface DatiTavola {
  /** gg/mm/aaaa */
  data: string;
  /**
   * Codice da stampare nel cartiglio e nella scheda. Senza, si usa «id · misura».
   * Dopo l'unione con la parte A: passare `codicePezzo` di src/lib/configurazione.ts (vedi scripts/3d/pdf-entry.ts).
   */
  codice?: (config: Configurazione) => string;
}

const NERO = "#111820";
const GRIGIO = "#5a6878";
const BLU = "#0057b8";
const TENUE = "#c3ccd6";
/** scale normalizzate: [testo, fattore carta/reale] */
const SCALE: [string, number][] = [["5:1", 5], ["2:1", 2], ["1:1", 1], ["1:2", 0.5], ["1:2,5", 0.4], ["1:5", 0.2], ["1:10", 0.1], ["1:20", 0.05], ["1:50", 0.02]];
/** altezza del testo delle quote e lunghezza delle frecce, in mm sulla carta */
const CORPO_QUOTA = 2.5;
const FRECCIA = 2.2;

type Cella = { x: number; y: number; w: number; h: number };
type VistaPronta = { segmenti: Segmento2[]; quote: { segmenti: Segmento2[]; x: number; y: number; testo: string }[]; min: [number, number]; max: [number, number] };

/** Vista proiettata con le sue quote, tutto in mm reali nel piano della vista. `f` = freccia in mm reali. */
function preparaVista(m: Modello, vista: Vista, f: number, conQuote: boolean): VistaPronta {
  const pr = proietta(m.parti, vista);
  const base = baseVista(vista);
  const min: [number, number] = [...pr.min];
  const max: [number, number] = [...pr.max];
  const allarga = (x: number, y: number) => {
    min[0] = Math.min(min[0], x);
    min[1] = Math.min(min[1], y);
    max[0] = Math.max(max[0], x);
    max[1] = Math.max(max[1], y);
  };
  const quote: VistaPronta["quote"] = [];
  if (conQuote && vista !== "iso") {
    for (const q of m.quote.filter((x) => x.viste.includes(vista))) {
      const d = disegnaQuota(q, f);
      const segmenti = d.segmenti.map(([a, b]): Segmento2 => [...nelPiano(a, base), ...nelPiano(b, base)]);
      const [x, y] = nelPiano(d.ancora, base);
      for (const s of segmenti) {
        allarga(s[0], s[1]);
        allarga(s[2], s[3]);
      }
      // spazio per il testo (larghezza stimata)
      const mezzo = (d.testo.length * CORPO_QUOTA * 0.3 * f) / FRECCIA;
      allarga(x - mezzo, y - f);
      allarga(x + mezzo, y + f);
      quote.push({ segmenti, x, y, testo: d.testo });
    }
  }
  return { segmenti: pr.segmenti, quote, min, max };
}

/** Disegna una vista preparata dentro la cella, alla scala data (mm carta per mm reale). */
function posaVista(out: Primitiva[], v: VistaPronta, cella: Cella, scala: number, etichetta: string) {
  const cx = cella.x + cella.w / 2;
  const cy = cella.y + cella.h / 2 + 2;
  const mx = (v.min[0] + v.max[0]) / 2;
  const my = (v.min[1] + v.max[1]) / 2;
  const X = (x: number) => cx + (x - mx) * scala;
  const Y = (y: number) => cy - (y - my) * scala;
  for (const [x1, y1, x2, y2] of v.segmenti) out.push({ t: "linea", x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2), spessore: 0.3, colore: NERO });
  for (const q of v.quote) for (const [x1, y1, x2, y2] of q.segmenti) out.push({ t: "linea", x1: X(x1), y1: Y(y1), x2: X(x2), y2: Y(y2), spessore: 0.13, colore: BLU });
  // testi delle quote: se due si sovrappongono, il secondo si sposta accanto (sopra, sotto, di lato)
  const alto = CORPO_QUOTA * 1.5;
  const posti: [number, number, number, number][] = [];
  for (const q of v.quote) {
    const largo = q.testo.length * CORPO_QUOTA * 0.72 + 1;
    const spostamenti: [number, number][] = [[0, 0], [0, -alto], [0, alto], [largo * 0.7, -alto], [-largo * 0.7, alto], [0, -2 * alto], [0, 2 * alto], [largo, 0], [-largo, 0]];
    let scelto: [number, number, number, number] | null = null;
    let dove = spostamenti[0];
    for (const sp of spostamenti) {
      const x0 = X(q.x) + sp[0] - largo / 2;
      const y0 = Y(q.y) + sp[1] - alto / 2;
      const r: [number, number, number, number] = [x0, y0, x0 + largo, y0 + alto];
      if (!scelto) scelto = r;
      if (!posti.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) {
        scelto = r;
        dove = sp;
        break;
      }
    }
    posti.push(scelto!);
    out.push({ t: "testo", x: X(q.x) + dove[0], y: Y(q.y) + dove[1] + CORPO_QUOTA * 0.36, testo: q.testo, corpo: CORPO_QUOTA, colore: BLU, allinea: "centro", sfondo: true });
  }
  out.push({ t: "testo", x: cella.x + 1.5, y: cella.y + 4, testo: etichetta, corpo: 2.3, colore: GRIGIO, grassetto: true });
}

function scalaPer(viste: { v: VistaPronta; cella: Cella }[]): [string, number] {
  const sta = (k: number) => viste.every(({ v, cella }) => (v.max[0] - v.min[0]) * k <= cella.w - 6 && (v.max[1] - v.min[1]) * k <= cella.h - 10);
  return SCALE.find(([, k]) => sta(k)) ?? SCALE[SCALE.length - 1];
}

function cornice(out: Primitiva[], W: number, H: number) {
  out.push({ t: "rett", x: 7, y: 7, w: W - 14, h: H - 14, bordo: NERO, spessore: 0.35 });
}

type Intestazione = { nome: string; codice: string; wr: string; famiglia: string };

function intestazione(config: Configurazione, m: Modello, dati: DatiTavola): Intestazione {
  if (config.prodottoId.startsWith(PREFISSO_FLANGIA)) {
    const id = config.prodottoId.slice(PREFISSO_FLANGIA.length);
    return { nome: `Flangia ${m.nome}`, codice: id, wr: m.wr, famiglia: "flangia" };
  }
  let codice = `${m.id} · ${m.wr}`;
  try {
    codice = dati.codice?.(config) || codice;
  } catch {
    // un codice che non si calcola non deve fermare il PDF
  }
  return { nome: m.nome, codice, wr: m.wr, famiglia: m.famiglia };
}

/* ------------------------------------------------------------------ SEZIONE */

/**
 * Sezione A-A di una flangia sul piano y = 0 (lungo il lato largo della guida): piastra, foro della
 * guida, gola e cava choke con le loro quote. Disegnata direttamente dallo schema (stesse misure del 3D).
 */
function posaSezione(out: Primitiva[], cella: Cella, s: SchemaFlangia, a: number, scala: number) {
  const W = s.larghezza;
  const t = s.spessore;
  const cx = cella.x + cella.w / 2;
  const cy = cella.y + cella.h / 2 - 2;
  const X = (x: number) => cx + x * scala;
  const Z = (z: number) => cy - (z + t / 2) * scala;
  const rett = (x1: number, x2: number, z1: number, z2: number, riempi: string) =>
    out.push({ t: "rett", x: X(Math.min(x1, x2)), y: Z(Math.max(z1, z2)), w: Math.abs(x2 - x1) * scala, h: Math.abs(z2 - z1) * scala, riempi, bordo: NERO, spessore: 0.3 });
  // piastra (due metà ai lati del foro della guida)
  rett(-W / 2, -a / 2, 0, -t, "#d9dee5");
  rett(a / 2, W / 2, 0, -t, "#d9dee5");
  // tratteggio a 45° sulle due metà
  for (const [x0, x1] of [[-W / 2, -a / 2], [a / 2, W / 2]] as const) {
    for (let k = x0 - t; k < x1; k += 1.6 / scala + 0.4) {
      const xa = Math.max(x0, k);
      const xb = Math.min(x1, k + t);
      if (xb <= xa) continue;
      out.push({ t: "linea", x1: X(xa), y1: Z(-(xa - k)), x2: X(xb), y2: Z(-(xb - k)), spessore: 0.1, colore: GRIGIO });
    }
  }
  // cave: anello → x tra raggio interno ed esterno; rettangolare → metà dei lati lungo a
  const cave: { nome: string; x1: number; x2: number; prof: number }[] = [];
  if (s.choke) cave.push({ nome: "choke", x1: s.choke.dInt / 2, x2: s.choke.dEst / 2, prof: Math.min(s.choke.prof, t - 0.01) });
  if (s.gola?.tipo === "anello") cave.push({ nome: "gola", x1: s.gola.dInt / 2, x2: s.gola.dEst / 2, prof: s.gola.prof });
  if (s.gola?.tipo === "rett") cave.push({ nome: "gola", x1: s.gola.intA / 2, x2: s.gola.estA / 2, prof: s.gola.prof });
  let riga = 0;
  for (const c of cave) {
    for (const sg of [1, -1]) rett(sg * c.x1, sg * c.x2, 0, -c.prof, "#ffffff");
    const testo = s.gola?.tipo === "rett" && c.nome === "gola"
      ? `gola ${fmt(s.gola.intA)}×${fmt(s.gola.intB)} / ${fmt(s.gola.estA)}×${fmt(s.gola.estB)} · prof. ${fmt(c.prof)}`
      : `${c.nome} Ø${fmt(c.x1 * 2)} / Ø${fmt(c.x2 * 2)} · prof. ${fmt(c.prof)}`;
    out.push({ t: "linea", x1: X((c.x1 + c.x2) / 2), y1: Z(-c.prof / 2), x2: X((c.x1 + c.x2) / 2), y2: Z(0) - 8 - riga * 4.5, spessore: 0.13, colore: BLU });
    out.push({ t: "testo", x: X((c.x1 + c.x2) / 2) + 1, y: Z(0) - 8.6 - riga * 4.5, testo: testo, corpo: CORPO_QUOTA, colore: BLU, sfondo: true });
    riga++;
  }
  // quote: ingombro, foro guida, spessore
  const yq = Z(-t) + 6;
  out.push({ t: "linea", x1: X(-W / 2), y1: yq, x2: X(W / 2), y2: yq, spessore: 0.13, colore: BLU });
  out.push({ t: "testo", x: cx, y: yq + 3.6, testo: `${s.forma === "tonda" ? "Ø" : ""}${fmt(W)}`, corpo: CORPO_QUOTA, colore: BLU, allinea: "centro", sfondo: true });
  out.push({ t: "testo", x: cx, y: Z(-t / 2) + 1, testo: `a ${fmt(a)}`, corpo: 2.2, colore: GRIGIO, allinea: "centro" });
  out.push({ t: "linea", x1: X(W / 2) + 4, y1: Z(0), x2: X(W / 2) + 4, y2: Z(-t), spessore: 0.13, colore: BLU });
  out.push({ t: "testo", x: X(W / 2) + 5.5, y: Z(-t / 2) + 1, testo: fmt(t), corpo: CORPO_QUOTA, colore: BLU, sfondo: true });
  out.push({ t: "testo", x: cella.x + 1.5, y: cella.y + 4, testo: "SEZIONE A-A (sul lato largo della guida)", corpo: 2.3, colore: GRIGIO, grassetto: true });
  if (!cave.length) out.push({ t: "testo", x: cella.x + 1.5, y: cella.y + 8, testo: "flangia piana: né gola né choke", corpo: 2, colore: GRIGIO });
}

/* ------------------------------------------------------------------ DISEGNO */

export function tavolaDisegno(config: Configurazione, cat: Catalogo, dati: DatiTavola): Tavola {
  const W = 297;
  const H = 210;
  const out: Primitiva[] = [];
  const m = costruisciModello(config, cat);
  const ints = intestazione(config, m, dati);
  cornice(out, W, H);

  // celle: a sinistra lato (sopra) e alto (sotto, allineata); a destra fronte, isometrica, cartiglio
  const sx = 9;
  const top = 9;
  const larghSx = 170;
  const altezzaViste = H - 18;
  const lato: Cella = { x: sx, y: top, w: larghSx, h: altezzaViste / 2 };
  const alto: Cella = { x: sx, y: top + altezzaViste / 2, w: larghSx, h: altezzaViste / 2 };
  const dx = sx + larghSx;
  const larghDx = W - 9 - dx;
  const altCartiglio = 40;
  const altFronte = 98;
  const fronte: Cella = { x: dx, y: top, w: larghDx, h: altFronte };
  const iso: Cella = { x: dx, y: top + altFronte, w: larghDx, h: altezzaViste - altFronte - altCartiglio };

  // prima passata a scala 1:1 per scegliere la scala comune, poi le quote alla dimensione giusta sulla carta
  let scala = scalaPer([
    { v: preparaVista(m, "lato", FRECCIA, true), cella: lato },
    { v: preparaVista(m, "alto", FRECCIA, true), cella: alto },
    { v: preparaVista(m, "fronte", FRECCIA, true), cella: fronte },
  ]);
  let viste = (["lato", "alto", "fronte"] as const).map((n) => preparaVista(m, n, FRECCIA / scala[1], true));
  // le quote a scala ridotta occupano più spazio reale: se non ci stanno più si scende di una scala
  const riprova = scalaPer([
    { v: viste[0], cella: lato },
    { v: viste[1], cella: alto },
    { v: viste[2], cella: fronte },
  ]);
  if (riprova[1] < scala[1]) {
    scala = riprova;
    viste = (["lato", "alto", "fronte"] as const).map((n) => preparaVista(m, n, FRECCIA / scala[1], true));
  }
  posaVista(out, viste[0], lato, scala[1], "VISTA LATERALE");
  const soloFlangia = config.prodottoId.startsWith(PREFISSO_FLANGIA) ? flangiaDi(cat, config.prodottoId.slice(PREFISSO_FLANGIA.length)) : undefined;
  const sezW = soloFlangia ? sezioneDi(cat, config.wr) : undefined;
  if (soloFlangia && sezW) {
    const sch = schemaFlangia(soloFlangia, sezW);
    const [testoK, k] = SCALE.find(([, f]) => sch.larghezza * f <= alto.w - 40 && sch.spessore * f <= alto.h - 50) ?? SCALE[SCALE.length - 1];
    posaSezione(out, alto, sch, sezW.a, k);
    out.push({ t: "testo", x: alto.x + alto.w - 2, y: alto.y + 4, testo: `scala ${testoK}`, corpo: 2.3, colore: GRIGIO, allinea: "dx" });
  } else posaVista(out, viste[1], alto, scala[1], "VISTA DALL'ALTO");
  posaVista(out, viste[2], fronte, scala[1], "VISTA FRONTALE (FLANGIA A)");
  const vIso = preparaVista(m, "iso", 1, false);
  const kIso = Math.min((iso.w - 8) / Math.max(vIso.max[0] - vIso.min[0], 1), (iso.h - 10) / Math.max(vIso.max[1] - vIso.min[1], 1));
  posaVista(out, vIso, iso, kIso, "ISOMETRICA (NON IN SCALA)");

  // divisori tenui tra le celle
  out.push({ t: "linea", x1: dx, y1: 7, x2: dx, y2: H - 7, spessore: 0.13, colore: TENUE });
  out.push({ t: "linea", x1: 7, y1: alto.y, x2: dx, y2: alto.y, spessore: 0.13, colore: TENUE });
  out.push({ t: "linea", x1: dx, y1: iso.y, x2: W - 7, y2: iso.y, spessore: 0.13, colore: TENUE });

  // cartiglio
  const cx = dx;
  const cy = H - 7 - altCartiglio;
  const cw = W - 7 - dx;
  out.push({ t: "rett", x: cx, y: cy, w: cw, h: altCartiglio, bordo: NERO, spessore: 0.35, riempi: "#ffffff" });
  const righe = [10, 20, 30];
  for (const r of righe) out.push({ t: "linea", x1: cx, y1: cy + r, x2: cx + cw, y2: cy + r, spessore: 0.18, colore: NERO });
  const meta = cx + cw / 2;
  out.push({ t: "linea", x1: meta, y1: cy + 10, x2: meta, y2: cy + altCartiglio, spessore: 0.18, colore: NERO });
  out.push({ t: "logo", x: cx + 2.5, y: cy + 2.2, w: 44, h: 5.6 });
  out.push({ t: "testo", x: cx + cw - 2.5, y: cy + 6.4, testo: "DISEGNO QUOTATO", corpo: 2.6, colore: GRIGIO, grassetto: true, allinea: "dx" });
  const casella = (x: number, y: number, etichetta: string, valore: string, largh: number) => {
    out.push({ t: "testo", x: x + 2, y: y + 3.2, testo: etichetta, corpo: 1.9, colore: GRIGIO });
    out.push({ t: "testo", x: x + 2, y: y + 8, testo: valore, corpo: 3.3, colore: NERO, grassetto: true, larghezzaMax: largh - 4 });
  };
  casella(cx, cy + 10, "NOME PEZZO", ints.nome, cw / 2);
  casella(meta, cy + 10, "CODICE", ints.codice, cw / 2);
  casella(cx, cy + 20, "MISURA", ints.wr, cw / 2);
  casella(meta, cy + 20, "SCALA", scala[0], cw / 2);
  casella(cx, cy + 30, "DATA", dati.data, cw / 2);
  casella(meta, cy + 30, "UNITÀ", "Misure in mm", cw / 2);

  // righe di nota
  const dis = soloFlangia ? disegnoDi(soloFlangia.id) : undefined;
  out.push({ t: "testo", x: 9, y: H - 3, testo: dis ? `Misure in mm · quote dal disegno ${dis.fonte.file.split("/").pop()} (pag. ${dis.fonte.pagina}) · non sostituisce il disegno di officina` : "Misure in mm · quote nominali senza tolleranze · disegno generato dalle misure del pezzo, non sostituisce il disegno di officina", corpo: 2, colore: GRIGIO });
  if (m.avvisi.length) out.push({ t: "testo", x: sx + 1.5, y: H - 10, testo: `Da verificare: ${m.avvisi.join(" · ")}`, corpo: 1.9, colore: GRIGIO, larghezzaMax: larghSx - 4 });
  liberaModello(m);
  return { larghezza: W, altezza: H, titolo: `Disegno ${ints.nome} ${ints.wr}`, primitive: out };
}

/* ------------------------------------------------------------------- SCHEDA */

const ETICHETTE: Record<string, string> = {
  materiale: "Materiale",
  lunghezza: "Lunghezza",
  angolo: "Angolo della curva",
  raggio: "Raggio sull'asse",
  gambaA: "Tratto diritto lato A",
  gambaB: "Tratto diritto lato B",
  piano: "Piano della curva",
  rotazione: "Rotazione",
  passo: "Passo dell'ondulazione",
  altezzaOnda: "Altezza dell'ondulazione",
  wr2: "Misura lato B",
  disassamento: "Disassamento",
  diametroAttacco: "Diametro dell'attacco",
  altezzaAttacco: "Altezza dell'attacco",
  spessore: "Spessore",
  torsione: "Torsione",
};
const IN_GRADI = new Set(["angolo", "rotazione", "torsione"]);

function descriviFlangia(fl: Flangia, cat: Catalogo): { forma: string; fori: string } {
  const sez = fl.perWR.map((w) => sezioneDi(cat, w)).find(Boolean);
  if (!sez) return { forma: fl.lato ? `lato ${fmt(fl.lato)}` : fl.diametroEsterno ? `Ø${fmt(fl.diametroEsterno)}` : "—", fori: "—" };
  const s = schemaFlangia(fl, sez);
  const forma = s.forma === "tonda" ? `tonda Ø${fmt(s.larghezza)}` : s.forma === "quadrata" ? `quadrata ${fmt(s.larghezza)}` : `rettangolare ${fmt(s.larghezza)} × ${fmt(s.altezza)}`;
  const d = [...new Set(s.fori.map((f) => fmt(f.d)))].join(" / ");
  const interassi = s.forma === "tonda" ? `su Ø${fmt(s.cerchioFori)}` : `interassi ${fmt(s.interasseX)} × ${fmt(s.interasseY)}`;
  return { forma, fori: `${s.fori.length} × Ø${d} · ${interassi}` };
}

export function tavolaScheda(config: Configurazione, cat: Catalogo, dati: DatiTavola): Tavola {
  const W = 210;
  const H = 297;
  const out: Primitiva[] = [];
  const m = costruisciModello(config, cat);
  const ints = intestazione(config, m, dati);
  const mar = 14;
  let y = 14;

  // testata
  out.push({ t: "logo", x: mar, y, w: 50, h: 6.4 });
  out.push({ t: "testo", x: W - mar, y: y + 4.6, testo: "SCHEDA TECNICA", corpo: 2.8, colore: GRIGIO, grassetto: true, allinea: "dx" });
  y += 10;
  out.push({ t: "linea", x1: mar, y1: y, x2: W - mar, y2: y, spessore: 0.5, colore: BLU });
  y += 10;
  out.push({ t: "testo", x: mar, y, testo: ints.nome, corpo: 6.4, colore: NERO, grassetto: true, larghezzaMax: 112 });
  y += 6;
  out.push({ t: "testo", x: mar, y, testo: `Codice ${ints.codice}`, corpo: 3.2, colore: GRIGIO });

  // piccola isometrica in alto a destra
  const iso: Cella = { x: W - mar - 62, y: 27, w: 62, h: 50 };
  const vIso = preparaVista(m, "iso", 1, false);
  const kIso = Math.min((iso.w - 6) / Math.max(vIso.max[0] - vIso.min[0], 1), (iso.h - 8) / Math.max(vIso.max[1] - vIso.min[1], 1));
  out.push({ t: "rett", x: iso.x, y: iso.y, w: iso.w, h: iso.h, bordo: TENUE, spessore: 0.2 });
  posaVista(out, vIso, iso, kIso, "ISOMETRICA");

  const colonna = W - mar * 2;
  const titolo = (testo: string) => {
    y += 9;
    out.push({ t: "testo", x: mar, y, testo: testo.toUpperCase(), corpo: 2.9, colore: BLU, grassetto: true });
    y += 2;
    out.push({ t: "linea", x1: mar, y1: y, x2: W - mar, y2: y, spessore: 0.2, colore: TENUE });
  };
  const riga = (etichetta: string, valore: string, largh = colonna, quota = 0.42) => {
    const x0 = mar;
    y += 5.4;
    out.push({ t: "testo", x: x0, y, testo: etichetta, corpo: 3, colore: GRIGIO, larghezzaMax: largh * quota - 2 });
    out.push({ t: "testo", x: x0 + largh * quota, y, testo: valore, corpo: 3, colore: NERO, larghezzaMax: largh * (1 - quota) });
    out.push({ t: "linea", x1: x0, y1: y + 1.7, x2: x0 + largh, y2: y + 1.7, spessore: 0.1, colore: TENUE });
  };
  const stretta = colonna - 68;
  const sez = sezioneDi(cat, config.wr)!;
  y = 50;

  const eFlangia = config.prodottoId.startsWith(PREFISSO_FLANGIA);
  if (eFlangia) {
    const fl = flangiaDi(cat, config.prodottoId.slice(PREFISSO_FLANGIA.length))!;
    const d = descriviFlangia(fl, cat);
    const dis = disegnoDi(fl.id);
    const sch = schemaFlangia(fl, sez);
    y -= 9;
    titolo("Dati");
    riga("Standard", fl.standard, stretta);
    riga("Per le misure", fl.perWR.join(", "), stretta);
    riga("Sezione della guida a × b", `${fmt(sez.a)} × ${fmt(sez.b)} mm (${sez.wr})`, stretta);
    riga("Fonte delle quote", dis ? `${dis.fonte.file} · pag. ${dis.fonte.pagina}` : `${fl.fonte} (non verificata sui disegni interni)`, stretta);
    y = Math.max(y, 82);
    titolo("Misure");
    riga("Forma e ingombro", `${d.forma} mm${sch.raggioAngoli ? ` · angoli R${fmt(sch.raggioAngoli)}` : ""}`);
    riga("Spessore", `${fmt(sch.spessore)} mm`);
    riga("Fori", `${d.fori} mm`);
    const g = sch.gola;
    if (g) riga("Gola per guarnizione", g.tipo === "anello" ? `Ø${fmt(g.dInt)} / Ø${fmt(g.dEst)} · prof. ${fmt(g.prof)} mm` : `${fmt(g.intA)} × ${fmt(g.intB)} / ${fmt(g.estA)} × ${fmt(g.estB)} · R${fmt(g.r)} · prof. ${fmt(g.prof)} mm`);
    if (sch.choke) riga("Cava choke", `Ø${fmt(sch.choke.dInt)} / Ø${fmt(sch.choke.dEst)} · prof. ${fmt(sch.choke.prof)} mm`);
    if (fl.note) riga("Note", fl.note);
    titolo("Montata su");
    const prodotti = cat.prodotti.filter((p) => p.flangeCompatibili.includes(fl.id));
    riga("Prodotti", prodotti.length ? prodotti.map((p) => p.nome).join(", ") : "—");
    titolo("Finiture disponibili");
    // 07/12/2026 (titolare): le flange si verniciano su tutto il contorno, non sulla faccia di accoppiamento; non si rivestono
    for (const f of cat.finiture.filter((x) => x.zona === "esterno" && x.tipo !== "rivestimento" && !/nessun/i.test(x.id))) riga(f.nome, f.tipo === "verniciatura" ? "colore su richiesta · contorno esterno" : `${f.tipo} · solo esterno`);
    y += 6;
    out.push({ t: "testo", x: mar, y, testo: "Verniciatura: tutto il contorno esterno della flangia; la faccia frontale di accoppiamento resta senza vernice. Mai all'interno.", corpo: 2.7, colore: NERO, grassetto: true, larghezzaMax: colonna });
    const verifiche = dis ? [...dis.dubbi] : [...(fl.daVerificare ?? []), ...m.avvisi];
    if (verifiche.length) {
      titolo("Da verificare");
      for (const a of [...new Set(verifiche)]) riga("•", a, colonna, 0.04);
    }
  } else {
    const prodotto = prodottoDi(cat, config.prodottoId)!;
    const P = new Parametri(prodotto.parametri, config.parametri);
    y -= 9;
    titolo("Dati");
    riga("Famiglia", famigliaDi(prodotto.famiglia).riconosciuta ? prodotto.famiglia : `${prodotto.famiglia} (non riconosciuta)`, stretta);
    riga("Misura", `${sez.wr} · a × b = ${fmt(sez.a)} × ${fmt(sez.b)} mm`, stretta);
    riga("Misure disponibili", prodotto.misureWR.join(", "), stretta);
    riga("Spessore di parete", `${fmt(P.opz("parete") ?? sez.parete)} mm`, stretta);
    riga("Fonte", prodotto.fonte, stretta);
    y = Math.max(y, 82);
    titolo("Misure");
    const valori = { ...prodotto.parametri, ...config.parametri };
    for (const [k, v] of Object.entries(valori)) {
      const unita = typeof v === "number" ? (IN_GRADI.has(k) ? "°" : " mm") : "";
      riga(ETICHETTE[k] ?? k, `${typeof v === "number" ? fmt(v) : v}${unita}`);
    }
    if (config.verso && m.famiglia === "twist") riga("Verso", config.verso);
    titolo("Flange compatibili");
    const flange = prodotto.flangeCompatibili.map((id) => flangiaDi(cat, id)).filter((f): f is Flangia => Boolean(f));
    const perMisura = flangePer(cat, prodotto, config.wr).map((f) => f.id);
    for (const fl of flange.slice(0, 14)) {
      const d = descriviFlangia(fl, cat);
      riga(`${fl.nome}${perMisura.includes(fl.id) ? "" : `  (${fl.perWR.join(", ")})`}`, `${d.forma} · sp. ${fmt(fl.spessore)} · ${d.fori}`, colonna, 0.27);
    }
    if (flange.length > 14) riga("…", `altre ${flange.length - 14} flange`);
    titolo("Finiture disponibili");
    // 19/12/2026: solo le finiture ammesse per la famiglia del pezzo (stesse regole di src/data/finiture.ts)
    const ammesse = cat.finiture.filter((x) => {
      const fam = (x as { famiglie?: readonly string[] }).famiglie;
      return !fam || fam.includes(prodotto.famiglia);
    });
    const meta = colonna / 2 - 3;
    const y0 = y;
    for (const zona of ["interno", "esterno"] as const) {
      y = y0;
      const x0 = zona === "interno" ? mar : mar + colonna / 2 + 3;
      y += 5.4;
      out.push({ t: "testo", x: x0, y, testo: zona === "interno" ? "Interno (solo trattamenti)" : "Esterno", corpo: 3, colore: NERO, grassetto: true });
      for (const f of ammesse.filter((x) => x.zona === zona && !(zona === "interno" && x.tipo === "verniciatura"))) {
        y += 5.2;
        if (f.colore) out.push({ t: "rett", x: x0, y: y - 2.6, w: 3, h: 3, riempi: f.colore, bordo: GRIGIO, spessore: 0.1 });
        out.push({ t: "testo", x: x0 + 4.5, y, testo: `${f.nome} (${f.tipo})`, corpo: 2.9, colore: NERO, larghezzaMax: meta - 5 });
      }
    }
    y = Math.max(y, y0 + 5.4 + 5.2 * Math.max(...(["interno", "esterno"] as const).map((z) => ammesse.filter((x) => x.zona === z).length)));
    y += 6;
    out.push({ t: "testo", x: mar, y, testo: "La verniciatura va solo all'esterno: mai all'interno della guida, mai sulla faccia di accoppiamento delle flange.", corpo: 2.7, colore: NERO, grassetto: true, larghezzaMax: colonna });
    const scelte = [...config.finitureInterne, ...config.finitureEsterne].map((id) => finituraDi(cat, id)?.nome).filter(Boolean);
    if (scelte.length) {
      y += 5;
      out.push({ t: "testo", x: mar, y, testo: `Finiture di questa configurazione: ${scelte.join(", ")}`, corpo: 2.8, colore: NERO, larghezzaMax: colonna });
    }
    const daVerificare = [...(prodotto.daVerificare ?? []), ...m.avvisi];
    if (daVerificare.length && y < H - 50) {
      titolo("Da verificare");
      for (const a of [...new Set(daVerificare)].slice(0, 6)) riga("•", a, colonna, 0.04);
    }
  }

  out.push({ t: "linea", x1: mar, y1: H - 16, x2: W - mar, y2: H - 16, spessore: 0.2, colore: TENUE });
  out.push({ t: "testo", x: mar, y: H - 11, testo: "Misure in mm · quote nominali senza tolleranze · scheda generata dai dati del sito", corpo: 2.5, colore: GRIGIO });
  out.push({ t: "testo", x: W - mar, y: H - 11, testo: dati.data, corpo: 2.5, colore: GRIGIO, allinea: "dx" });
  liberaModello(m);
  return { larghezza: W, altezza: H, titolo: `Scheda tecnica ${ints.nome} ${ints.wr}`, primitive: out };
}

/* ------------------------------------------------------- ELENCO DELLE FLANGE */

/** Id riservato dei due PDF d'insieme: /download/disegno/flange.pdf e /download/scheda/flange.pdf. */
export const ID_ELENCO_FLANGE = "flange";

/**
 * Tutte le flange in due documenti a più pagine: le viste frontali (griglia) e la tabella delle misure.
 * Sono i PDF collegati dalla pagina /flange.
 */
export function tavoleElencoFlange(cat: Catalogo, dati: DatiTavola): { disegno: Tavola[]; scheda: Tavola[] } {
  const flange = cat.flange.filter((f) => flangiaDisegnabile(cat, f));

  // DISEGNO: 12 viste frontali per pagina
  const W = 297;
  const H = 210;
  const col = 4;
  const rig = 3;
  const perPagina = col * rig;
  const pagine = Math.max(1, Math.ceil(flange.length / perPagina));
  const disegno: Tavola[] = [];
  for (let pag = 0; pag < pagine; pag++) {
    const out: Primitiva[] = [];
    cornice(out, W, H);
    out.push({ t: "logo", x: 10, y: 9.5, w: 44, h: 5.6 });
    out.push({ t: "testo", x: W - 10, y: 14, testo: `FLANGE · VISTE FRONTALI · pagina ${pag + 1} di ${pagine}`, corpo: 2.6, colore: GRIGIO, grassetto: true, allinea: "dx" });
    out.push({ t: "linea", x1: 7, y1: 18, x2: W - 7, y2: 18, spessore: 0.2, colore: NERO });
    const cw = (W - 14) / col;
    const ch = (H - 7 - 18 - 8) / rig;
    flange.slice(pag * perPagina, (pag + 1) * perPagina).forEach((fl, i) => {
      const cella: Cella = { x: 7 + (i % col) * cw, y: 18 + Math.floor(i / col) * ch, w: cw, h: ch };
      out.push({ t: "rett", x: cella.x, y: cella.y, w: cella.w, h: cella.h, bordo: TENUE, spessore: 0.13 });
      const d = descriviFlangia(fl, cat);
      try {
        const m = costruisciModello(configurazioneFlangia(cat, fl), cat);
        const pr = proietta(m.parti, "fronte", { pixelMax: 520 });
        liberaModello(m);
        const k = Math.min((cella.w - 12) / Math.max(pr.max[0] - pr.min[0], 1), (cella.h - 24) / Math.max(pr.max[1] - pr.min[1], 1));
        const cx = cella.x + cella.w / 2;
        const cy = cella.y + (cella.h - 13) / 2 + 2;
        const mx = (pr.min[0] + pr.max[0]) / 2;
        const my = (pr.min[1] + pr.max[1]) / 2;
        for (const [x1, y1, x2, y2] of pr.segmenti) out.push({ t: "linea", x1: cx + (x1 - mx) * k, y1: cy - (y1 - my) * k, x2: cx + (x2 - mx) * k, y2: cy - (y2 - my) * k, spessore: 0.25, colore: NERO });
      } catch {
        out.push({ t: "testo", x: cella.x + cella.w / 2, y: cella.y + cella.h / 2, testo: "non disegnabile", corpo: 2.4, colore: GRIGIO, allinea: "centro" });
      }
      out.push({ t: "testo", x: cella.x + 2, y: cella.y + cella.h - 9.6, testo: `${fl.nome} · ${fl.perWR.join(", ")}`, corpo: 2.7, colore: NERO, grassetto: true, larghezzaMax: cella.w - 4 });
      out.push({ t: "testo", x: cella.x + 2, y: cella.y + cella.h - 5.6, testo: `${d.forma} · sp. ${fmt(fl.spessore)}`, corpo: 2.2, colore: GRIGIO, larghezzaMax: cella.w - 4 });
      out.push({ t: "testo", x: cella.x + 2, y: cella.y + cella.h - 2, testo: d.fori, corpo: 2.2, colore: GRIGIO, larghezzaMax: cella.w - 4 });
    });
    out.push({ t: "testo", x: 9, y: H - 3, testo: `Misure in mm · quote nominali senza tolleranze · viste non in scala tra loro · ${dati.data}`, corpo: 2, colore: GRIGIO });
    disegno.push({ larghezza: W, altezza: H, titolo: "Flange: viste frontali", primitive: out });
  }

  // SCHEDA: tabella delle misure
  const w = 210;
  const h = 297;
  const mar = 12;
  const passo = 5.1;
  const righePerPagina = Math.floor((h - 34 - 20) / passo);
  const pagineT = Math.max(1, Math.ceil(flange.length / righePerPagina));
  const colonne: [string, number, number][] = [["Sigla", mar, 34], ["Norma", mar + 35, 34], ["Misura", mar + 70, 26], ["Forma e ingombro", mar + 97, 42], ["Sp.", mar + 140, 9], ["Fori", mar + 150, w - mar * 2 - 150]];
  const scheda: Tavola[] = [];
  for (let pag = 0; pag < pagineT; pag++) {
    const out: Primitiva[] = [];
    out.push({ t: "logo", x: mar, y: 12, w: 50, h: 6.4 });
    out.push({ t: "testo", x: w - mar, y: 16.6, testo: `FLANGE · TABELLA DELLE MISURE · pagina ${pag + 1} di ${pagineT}`, corpo: 2.6, colore: GRIGIO, grassetto: true, allinea: "dx" });
    out.push({ t: "linea", x1: mar, y1: 22, x2: w - mar, y2: 22, spessore: 0.5, colore: BLU });
    let y = 29;
    for (const [nome, x] of colonne) out.push({ t: "testo", x, y, testo: nome.toUpperCase(), corpo: 2.3, colore: BLU, grassetto: true });
    out.push({ t: "linea", x1: mar, y1: y + 1.6, x2: w - mar, y2: y + 1.6, spessore: 0.2, colore: NERO });
    for (const fl of flange.slice(pag * righePerPagina, (pag + 1) * righePerPagina)) {
      y += passo;
      const d = descriviFlangia(fl, cat);
      const celle = [fl.nome, fl.standard, fl.perWR.join(", "), d.forma, fmt(fl.spessore), d.fori];
      celle.forEach((testo, i) => out.push({ t: "testo", x: colonne[i][1], y, testo, corpo: 2.5, colore: i === 0 ? NERO : "#2c3846", grassetto: i === 0, larghezzaMax: colonne[i][2] - 1.5 }));
      out.push({ t: "linea", x1: mar, y1: y + 1.5, x2: w - mar, y2: y + 1.5, spessore: 0.08, colore: TENUE });
    }
    out.push({ t: "linea", x1: mar, y1: h - 16, x2: w - mar, y2: h - 16, spessore: 0.2, colore: TENUE });
    out.push({ t: "testo", x: mar, y: h - 11, testo: "Misure in mm · quote nominali senza tolleranze · verniciatura solo sull'esterno, mai all'interno né sulla faccia di accoppiamento", corpo: 2.3, colore: GRIGIO });
    out.push({ t: "testo", x: w - mar, y: h - 11, testo: dati.data, corpo: 2.3, colore: GRIGIO, allinea: "dx" });
    scheda.push({ larghezza: w, altezza: h, titolo: "Flange: tabella delle misure", primitive: out });
  }
  return { disegno, scheda };
}
