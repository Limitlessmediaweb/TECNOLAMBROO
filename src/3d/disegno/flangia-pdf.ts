/**
 * PDF delle flange in stile Tecnolambro (anteprima per papà, 02/12/2026).
 *
 * Le QUOTE e la GEOMETRIA sono quelle di prima (schemaFlangia → src/3d/disegni-interni.ts): qui cambia
 * solo la grafica. Due documenti per flangia:
 *  - DISEGNO TECNICO, A4 orizzontale: vista frontale quotata con linea di taglio A-A, SEZIONE A-A con
 *    tratteggio (gola e choke), piccola vista 3D ombreggiata, cartiglio ISO, cornice.
 *  - SCHEDA TECNICA, A4 verticale: render 3D grande, tabella dati IT/EN, box preventivo con QR.
 * Disegnati come primitive in mm (origine in alto a sinistra) e scritti in PDF (pdf-lib, vettoriale)
 * e in SVG (stesse primitive: anteprime per /dev/confronto).
 *
 * Regola: nessun dato inventato. Materiale e finitura non sono nei dati delle flange → campi vuoti;
 * «Tolleranze generali: ___» resta da compilare.
 */
import { PDFDocument, StandardFontEmbedder, StandardFonts, degrees, rgb, LineCapStyle, type PDFFont, type PDFImage } from "pdf-lib";
import type { Flangia } from "@/data/types";
import { WR } from "@/data/wr";
import { bandaDitta } from "@/data/waveguides";
import { CATALOGO, sezioneDi } from "../dati";
import { disegnoDi, type DisegnoFlangia } from "../disegni-interni";
import { schemaFlangia, type SchemaFlangia } from "../geometria/flangia";
import { flangiaVerificata, FLANGE_VERIFICATE } from "../verificati";

/* ------------------------------------------------------------------ stile */

const NERO = "#111820";
const GRIGIO = "#5b6773";
const GRIGIO_CHIARO = "#c9d0d7";
const TRATTEGGIO = "#7b8794";
const ACCENTO = "#0066cc"; // --c-accent del sito
const FONDO_RENDER = "#f3f5f7";
const PT = 25.4 / 72; // 1 pt in mm

const AZIENDA = "Tecnolambro Microwave Components";
const PIEDE = "Tecnolambro Microwave Components · Miradolo Terme (PV) · info@tecnolambro.it · +39 375 577 1084 · tecnolambro.it";
const PIEDE_NOTA = "Documento indicativo: per la produzione fa fede il disegno approvato.";
const SITO = "https://tecnolambro.it";

/* ------------------------------------------------------------- primitive */

type P = [number, number];
export type Primitiva =
  | { t: "path"; punti: P[]; chiuso?: boolean; riempi?: string; tratto?: string; spessore?: number; tratteggio?: number[] }
  | { t: "testo"; x: number; y: number; s: string; pt: number; colore?: string; grassetto?: boolean; allinea?: "sx" | "centro" | "dx"; ruota?: number; fondo?: boolean }
  | { t: "img"; x: number; y: number; w: number; h: number; chiave: "logo" | "render" };

export interface Foglio {
  larghezza: number;
  altezza: number;
  titolo: string;
  primitive: Primitiva[];
}

const helv = StandardFontEmbedder.for(StandardFonts.Helvetica as unknown as Parameters<typeof StandardFontEmbedder.for>[0]);
const helvB = StandardFontEmbedder.for(StandardFonts.HelveticaBold as unknown as Parameters<typeof StandardFontEmbedder.for>[0]);
/** larghezza del testo in mm */
const largo = (s: string, pt: number, grassetto = false) => (grassetto ? helvB : helv).widthOfTextAtSize(winAnsi(s), pt) * PT;

function winAnsi(s: string): string {
  return s.replace(/→/g, "->").replace(/[−‐‑]/g, "-").replace(/[^ -~ -ÿ–—‘’“”•…€]/g, "?");
}

class Tela {
  p: Primitiva[] = [];
  linea(a: P, b: P, spessore = 0.25, tratto = NERO, tratteggio?: number[]) {
    this.p.push({ t: "path", punti: [a, b], tratto, spessore, tratteggio });
  }
  poli(punti: P[], o: { chiuso?: boolean; riempi?: string; tratto?: string; spessore?: number; tratteggio?: number[] } = {}) {
    this.p.push({ t: "path", punti, chiuso: o.chiuso ?? true, riempi: o.riempi, tratto: o.tratto, spessore: o.spessore, tratteggio: o.tratteggio });
  }
  rett(x: number, y: number, w: number, h: number, o: { riempi?: string; tratto?: string; spessore?: number } = {}) {
    this.poli([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o);
  }
  testo(x: number, y: number, s: string, pt: number, o: { colore?: string; grassetto?: boolean; allinea?: "sx" | "centro" | "dx"; ruota?: number; fondo?: boolean } = {}) {
    this.p.push({ t: "testo", x, y, s, pt, colore: o.colore ?? NERO, grassetto: o.grassetto, allinea: o.allinea, ruota: o.ruota, fondo: o.fondo });
  }
  /** testo che va a capo entro `w` mm; restituisce la y dopo l'ultima riga */
  paragrafo(x: number, y: number, s: string, pt: number, w: number, o: { colore?: string; grassetto?: boolean; interlinea?: number } = {}): number {
    const parole = s.split(" ");
    let riga = "";
    const passo = pt * PT * (o.interlinea ?? 1.3);
    for (const p of parole) {
      const prova = riga ? `${riga} ${p}` : p;
      if (largo(prova, pt, o.grassetto) > w && riga) {
        this.testo(x, y, riga, pt, o);
        y += passo;
        riga = p;
      } else riga = prova;
    }
    if (riga) {
      this.testo(x, y, riga, pt, o);
      y += passo;
    }
    return y;
  }
  img(x: number, y: number, w: number, h: number, chiave: "logo" | "render") {
    this.p.push({ t: "img", x, y, w, h, chiave });
  }
}

const cerchio = (cx: number, cy: number, r: number, n = 96): P[] => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((2 * Math.PI * i) / n), cy + r * Math.sin((2 * Math.PI * i) / n)]);

/** rettangolo con angoli raggiati, centrato */
function rettR(cx: number, cy: number, w: number, h: number, r: number): P[] {
  if (r <= 0) return [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]];
  const out: P[] = [];
  const angoli: [number, number, number][] = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
  for (const [ax, ay, a0] of angoli) for (let k = 0; k <= 8; k++) {
    const a = ((a0 + (90 * k) / 8) * Math.PI) / 180;
    out.push([cx + ax + r * Math.cos(a), cy - (ay + r * Math.sin(a))]);
  }
  return out;
}

/* -------------------------------------------------------------- numeri */

const num = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return String(r).replace(".", ",");
};

/* ---------------------------------------------------------------- quote */

const FRECCIA_L = 2.6;
const FRECCIA_M = 0.48;
const PT_QUOTA = 7.5;
const SP_SOTTILE = 0.18;
const SP_SPESSA = 0.5;

function freccia(t: Tela, punta: P, dx: number, dy: number) {
  // dx,dy: direzione in cui punta la freccia (unitaria)
  const bx = punta[0] - dx * FRECCIA_L;
  const by = punta[1] - dy * FRECCIA_L;
  t.poli([punta, [bx - dy * FRECCIA_M, by + dx * FRECCIA_M], [bx + dy * FRECCIA_M, by - dx * FRECCIA_M]], { riempi: NERO });
}

/**
 * Quota orizzontale tra x1 e x2 (carta). yr1/yr2 = y dei punti misurati; yl = y della linea di quota.
 * Testo sopra la linea; se non sta tra le frecce, frecce da fuori e testo a destra.
 */
function quotaH(t: Tela, x1: number, x2: number, yr1: number, yr2: number, yl: number, testo: string) {
  const su = yl < Math.min(yr1, yr2);
  for (const [x, yr] of [[x1, yr1], [x2, yr2]] as const) {
    const s = su ? -1 : 1;
    t.linea([x, yr + s * 1], [x, yl + s * 1.8], SP_SOTTILE);
  }
  const span = Math.abs(x2 - x1);
  const lt = largo(testo, PT_QUOTA);
  const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
  if (span > 2 * FRECCIA_L + 1.5 && lt + 2 < span) {
    t.linea([a, yl], [b, yl], SP_SOTTILE);
    freccia(t, [a, yl], -1, 0);
    freccia(t, [b, yl], 1, 0);
    t.testo((a + b) / 2, yl - 0.9, testo, PT_QUOTA, { allinea: "centro" });
  } else {
    t.linea([a - 5, yl], [b + 2 + lt + 1, yl], SP_SOTTILE);
    freccia(t, [a, yl], 1, 0);
    freccia(t, [b, yl], -1, 0);
    t.testo(b + 2.2, yl - 0.9, testo, PT_QUOTA);
  }
}

/** Quota verticale tra y1 e y2; xl = x della linea. Testo ruotato, letto da destra (a sinistra della linea). */
function quotaV(t: Tela, y1: number, y2: number, xr1: number, xr2: number, xl: number, testo: string) {
  const dx = xl > Math.max(xr1, xr2) ? 1 : -1;
  for (const [y, xr] of [[y1, xr1], [y2, xr2]] as const) t.linea([xr + dx * 1, y], [xl + dx * 1.8, y], SP_SOTTILE);
  const [a, b] = y1 < y2 ? [y1, y2] : [y2, y1];
  const span = b - a;
  const lt = largo(testo, PT_QUOTA);
  if (span > 2 * FRECCIA_L + 1.5 && lt + 2 < span) {
    t.linea([xl, a], [xl, b], SP_SOTTILE);
    freccia(t, [xl, a], 0, -1);
    freccia(t, [xl, b], 0, 1);
    t.testo(xl - 0.9, (a + b) / 2, testo, PT_QUOTA, { allinea: "centro", ruota: 90 });
  } else {
    t.linea([xl, a - 2 - lt - 1], [xl, b + 5], SP_SOTTILE);
    freccia(t, [xl, a], 0, 1);
    freccia(t, [xl, b], 0, -1);
    t.testo(xl - 0.9, a - 2.2, testo, PT_QUOTA, { allinea: "dx", ruota: 90 });
  }
}

/** Richiamo: freccia sul punto, linea obliqua, spalla orizzontale con il testo sopra. */
function richiamo(t: Tela, punta: P, gomito: P, testo: string, verso: 1 | -1 = 1) {
  const dx = punta[0] - gomito[0];
  const dy = punta[1] - gomito[1];
  const l = Math.hypot(dx, dy) || 1;
  t.linea(gomito, punta, SP_SOTTILE);
  freccia(t, punta, dx / l, dy / l);
  const lt = largo(testo, PT_QUOTA);
  const fine: P = [gomito[0] + verso * (lt + 2), gomito[1]];
  t.linea(gomito, fine, SP_SOTTILE);
  t.testo(verso === 1 ? gomito[0] + 1 : gomito[0] - 1, gomito[1] - 0.9, testo, PT_QUOTA, { allinea: verso === 1 ? "sx" : "dx" });
}

const ASSE = [5, 1, 0.6, 1];

/* -------------------------------------------------------- dati del pezzo */

export interface DatiFlangiaPdf {
  id: string;
  sigla: string;
  nome: string;
  wr: string;
  norma: string;
  stile: string;
  s: SchemaFlangia;
  a: number;
  b: number;
  d: DisegnoFlangia;
  banda?: string;
  prodotti: string[];
  sorelle: string[];
  finitureIt: string[];
  finitureEn: string[];
  url: string;
  verificata: boolean;
}

/** Dati della flangia per i due PDF. `nomiEn`: nomi inglesi delle finiture (messages/en.json → cfg.finiture). */
export function datiFlangia(id: string, nomiEn: Record<string, string> = {}): DatiFlangiaPdf {
  const fl = CATALOGO.flange.find((f) => f.id === id) as (Flangia & { stile?: string }) | undefined;
  const d = disegnoDi(id);
  if (!fl || !d) throw new Error(`flangia senza disegno: ${id}`);
  const wr = fl.perWR.find((w) => sezioneDi(CATALOGO, w)) ?? fl.perWR[0];
  const sez = sezioneDi(CATALOGO, wr);
  if (!sez) throw new Error(`misura sconosciuta: ${wr}`);
  const s = schemaFlangia(fl, sez);
  const w = WR.find((x) => x.id === wr);
  const fin = CATALOGO.finiture.filter((f) => f.zona === "esterno" && !/nessun/.test(f.id));
  return {
    id,
    sigla: d.sigla,
    nome: `Flangia ${d.sigla}`,
    wr,
    norma: fl.standard,
    stile: fl.stile ?? (d.choke ? "choke" : d.gola ? "gola" : "piana"),
    s,
    a: sez.a,
    b: sez.b,
    d,
    banda: w ? `${num(bandaDitta(wr, w).min)} – ${num(bandaDitta(wr, w).max)} GHz` : undefined,
    prodotti: CATALOGO.prodotti.filter((p) => p.flangeCompatibili.includes(id)).map((p) => p.nome),
    sorelle: FLANGE_VERIFICATE.filter((x) => x !== id && CATALOGO.flange.find((f) => f.id === x)?.perWR.includes(wr)).map((x) => disegnoDi(x)?.sigla ?? x),
    finitureIt: [...new Set(fin.map((f) => f.nome))],
    finitureEn: [...new Set(fin.map((f) => nomiEn[f.id] ?? f.nome))],
    url: `${SITO}/flange/${encodeURIComponent(id)}`,
    verificata: flangiaVerificata(id),
  };
}

/* ------------------------------------------------------------- comuni */

function piede(t: Tela, W: number, H: number, mar: number) {
  t.testo(mar, H - 4.2, PIEDE, 6.2, { colore: GRIGIO });
  t.testo(W - mar, H - 4.2, PIEDE_NOTA, 6.2, { colore: GRIGIO, allinea: "dx", grassetto: true });
}

const SCALE: [string, number][] = [["5:1", 5], ["2:1", 2], ["1:1", 1], ["1:2", 0.5], ["1:5", 0.2]];

/** Simbolo del metodo di proiezione europeo (primo diedro, ISO 5456-2): tronco di cono + cerchi a destra. */
function simboloProiezione(t: Tela, x: number, y: number, h: number) {
  const r1 = h * 0.25;
  const r2 = h * 0.5;
  const l = h * 0.9;
  t.poli([[x, y - r1], [x + l, y - r2], [x + l, y + r2], [x, y + r1]], { tratto: NERO, spessore: 0.3 });
  const cx = x + l + h * 0.35 + r2;
  t.poli(cerchio(cx, y, r2, 48), { tratto: NERO, spessore: 0.3 });
  t.poli(cerchio(cx, y, r1, 48), { tratto: NERO, spessore: 0.3 });
  t.linea([x - 1, y], [cx + r2 + 1, y], 0.15, NERO, ASSE);
  t.linea([cx, y - r2 - 1], [cx, y + r2 + 1], 0.15, NERO, ASSE);
}

/* ------------------------------------------------------------- DISEGNO */

export function foglioDisegno(D: DatiFlangiaPdf, data: string): Foglio {
  const W = 297;
  const H = 210;
  const t = new Tela();
  const mar = 10;
  const fondoCornice = H - 9;
  t.rett(mar, mar, W - 2 * mar, fondoCornice - mar, { tratto: NERO, spessore: SP_SPESSA });
  // tacche di centratura ai lati (ISO 5457)
  for (const [a, b] of [[[W / 2, mar], [W / 2, mar - 3]], [[W / 2, fondoCornice], [W / 2, fondoCornice + 2]], [[mar, (mar + fondoCornice) / 2], [mar - 3, (mar + fondoCornice) / 2]], [[W - mar, (mar + fondoCornice) / 2], [W - mar + 3, (mar + fondoCornice) / 2]]] as [P, P][]) t.linea(a, b, SP_SPESSA);

  const s = D.s;
  const Wp = s.larghezza;
  const Hp = s.altezza;
  // aree: frontale a sinistra, sezione a destra, cartiglio in basso a destra, 3D in basso a sinistra
  const cart = { x: W - mar - 180, y: fondoCornice - 44, w: 180, h: 44 };
  const fronte = { x: mar, y: mar, w: 150, h: cart.y - mar };
  const sezA = { x: mar + 150, y: mar, w: W - mar - (mar + 150), h: cart.y - mar - 2 };
  // spazio per quote e linea di taglio attorno alla vista frontale; 26 mm attorno alla sezione
  const sceltaScala = SCALE.find(([, k]) => Wp * k + 46 <= fronte.w && Hp * k + 44 <= fronte.h && Wp * k + 26 <= sezA.w && s.spessore * k + 70 <= sezA.h) ?? SCALE[SCALE.length - 1];
  const k = sceltaScala[1];

  /* --- vista frontale --- */
  const cx = fronte.x + fronte.w / 2 + 4;
  const cy = fronte.y + fronte.h / 2 + 2;
  const X = (x: number) => cx + x * k;
  const Y = (y: number) => cy - y * k;
  t.testo(fronte.x + 4, fronte.y + 6, "VISTA FRONTALE", 8, { grassetto: true });
  t.testo(fronte.x + 4, fronte.y + 9.6, "Front view", 6.5, { colore: GRIGIO });
  // contorno
  if (s.forma === "tonda") t.poli(cerchio(cx, cy, (Wp / 2) * k), { tratto: NERO, spessore: SP_SPESSA });
  else t.poli(rettR(cx, cy, Wp * k, Hp * k, (s.raggioAngoli ?? 0) * k), { tratto: NERO, spessore: SP_SPESSA });
  // apertura della guida
  t.rett(X(-D.a / 2), Y(D.b / 2), D.a * k, D.b * k, { tratto: NERO, spessore: SP_SPESSA });
  // gola e choke (spigoli visibili sulla faccia)
  const g = s.gola;
  if (g?.tipo === "anello") for (const r of [g.dInt / 2, g.dEst / 2]) t.poli(cerchio(cx, cy, r * k), { tratto: NERO, spessore: 0.3 });
  if (g?.tipo === "rett") {
    t.poli(rettR(cx, cy, g.intA * k, g.intB * k, Math.max(0, g.r - (g.estA - g.intA) / 2) * k), { tratto: NERO, spessore: 0.3 });
    t.poli(rettR(cx, cy, g.estA * k, g.estB * k, g.r * k), { tratto: NERO, spessore: 0.3 });
  }
  if (s.choke) for (const r of [s.choke.dInt / 2, s.choke.dEst / 2]) t.poli(cerchio(cx, cy, r * k), { tratto: NERO, spessore: 0.3 });
  // fori con assi
  for (const f of s.fori) {
    t.poli(cerchio(X(f.x), Y(f.y), (f.d / 2) * k, 40), { tratto: NERO, spessore: 0.35 });
    const e = (f.d / 2) * k + 1.2;
    t.linea([X(f.x) - e, Y(f.y)], [X(f.x) + e, Y(f.y)], 0.15, NERO, ASSE);
    t.linea([X(f.x), Y(f.y) - e], [X(f.x), Y(f.y) + e], 0.15, NERO, ASSE);
  }
  if (s.forma === "tonda" && s.cerchioFori) t.poli(cerchio(cx, cy, (s.cerchioFori / 2) * k), { tratto: NERO, spessore: 0.15, tratteggio: ASSE });
  // assi della flangia
  const est = Math.max(Wp, Hp) / 2;
  t.linea([X(-Wp / 2) - 4, cy], [X(Wp / 2) + 4, cy], 0.18, NERO, ASSE);
  t.linea([cx, Y(Hp / 2) - 4], [cx, Y(-Hp / 2) + 4], 0.18, NERO, ASSE);

  // linea di taglio A-A sull'asse orizzontale: tratti spessi alle estremità, frecce verso l'alto
  const xs = X(-Wp / 2) - 19;
  const xe = X(Wp / 2) + (s.forma === "tonda" ? 9 : 22);
  for (const x0 of [xs, xe]) {
    const verso = x0 === xs ? 1 : -1;
    t.linea([x0, cy], [x0 + verso * 5, cy], 0.7);
    t.linea([x0 + verso * 1.5, cy], [x0 + verso * 1.5, cy - 6], SP_SOTTILE);
    freccia(t, [x0 + verso * 1.5, cy - 6.8], 0, -1);
    t.testo(x0 + verso * 1.5 - verso * 3, cy - 7.5, "A", 10, { grassetto: true, allinea: "centro", colore: ACCENTO });
  }

  // quote: sotto (interasse fori X, ingombro), a destra (interasse Y, ingombro), sopra a (apertura), a sinistra b
  const yBase = Y(-Hp / 2);
  const xDx = X(Wp / 2);
  const tier = (n: number) => 8 + (n - 1) * 7;
  if (s.forma === "tonda") {
    quotaH(t, X(-Wp / 2), X(Wp / 2), cy, cy, yBase + tier(2), `Ø${num(Wp)}`);
    if (s.cerchioFori) quotaH(t, X(-s.cerchioFori / 2), X(s.cerchioFori / 2), cy, cy, yBase + tier(1), `Ø${num(s.cerchioFori)}`);
  } else {
    quotaH(t, X(-Wp / 2), X(Wp / 2), yBase, yBase, yBase + tier(2), num(Wp));
    quotaV(t, Y(Hp / 2), Y(-Hp / 2), xDx, xDx, xDx + tier(2), num(Hp));
    if (s.interasseX) {
      const fy = Math.min(...s.fori.map((f) => f.y));
      quotaH(t, X(-s.interasseX / 2), X(s.interasseX / 2), Y(fy), Y(fy), yBase + tier(1), num(s.interasseX));
    }
    if (s.interasseY) {
      const fx = Math.max(...s.fori.map((f) => f.x));
      quotaV(t, Y(s.interasseY / 2), Y(-s.interasseY / 2), X(fx), X(fx), xDx + tier(1), num(s.interasseY));
    }
  }
  // apertura a × b: a sopra, b a sinistra
  const yTop = Y(Hp / 2);
  quotaH(t, X(-D.a / 2), X(D.a / 2), Y(D.b / 2), Y(D.b / 2), yTop - 8, num(D.a));
  const xSx = X(-Wp / 2);
  quotaV(t, Y(D.b / 2), Y(-D.b / 2), X(-D.a / 2), X(-D.a / 2), xSx - 8, num(D.b));
  // fori: richiamo dal foro in alto a destra
  const gruppi = new Map<string, number>();
  for (const f of s.fori) gruppi.set(num(f.d), (gruppi.get(num(f.d)) ?? 0) + 1);
  const fTop = [...s.fori].sort((p, q) => q.y - p.y || q.x - p.x)[0];
  if (fTop) {
    const r = (fTop.d / 2) * k;
    const ang = Math.PI / 4;
    const punta: P = [X(fTop.x) + r * Math.cos(ang), Y(fTop.y) - r * Math.sin(ang)];
    const testoFori = [...gruppi].map(([d, n]) => `${n}× Ø${d}`).join(" + ");
    const gomitoY = Math.max(fronte.y + 16, Y(Hp / 2) - 9);
    richiamo(t, punta, [Math.max(punta[0] + 6, X(Wp / 2) - 4), gomitoY], testoFori);
  }
  if (s.raggioAngoli && s.forma !== "tonda") {
    const r = s.raggioAngoli;
    const c: P = [X(-Wp / 2 + r), Y(-Hp / 2 + r)];
    const p: P = [c[0] - r * k * Math.SQRT1_2, c[1] + r * k * Math.SQRT1_2];
    richiamo(t, p, [p[0] - 5, p[1] + 6 + tier(2) - 8], `R${num(r)}`, -1);
  }
  void est;

  /* --- sezione A-A --- */
  const sx0 = sezA.x + sezA.w / 2;
  const t0 = s.spessore;
  const zTop = sezA.y + 36 + 6; // y carta della faccia (z = 0)
  const SX = (x: number) => sx0 + x * k;
  const SZ = (z: number) => zTop - z * k; // z ≤ 0 verso il basso
  t.testo(sezA.x + 4, sezA.y + 6, "SEZIONE A-A", 8, { grassetto: true, colore: ACCENTO });
  t.testo(sezA.x + 4, sezA.y + 9.6, `Section A-A · scala ${sceltaScala[0]}`, 6.5, { colore: GRIGIO });
  // cave lungo X
  type Cava = { nome: string; x1: number; x2: number; prof: number };
  const cave: Cava[] = [];
  if (s.choke) cave.push({ nome: "choke", x1: s.choke.dInt / 2, x2: s.choke.dEst / 2, prof: Math.min(s.choke.prof, t0 - 0.01) });
  if (g?.tipo === "anello") cave.push({ nome: "gola", x1: g.dInt / 2, x2: g.dEst / 2, prof: g.prof });
  if (g?.tipo === "rett") cave.push({ nome: "gola", x1: g.intA / 2, x2: g.estA / 2, prof: g.prof });
  // fori tagliati dal piano y = 0
  const foriTagliati = s.fori.filter((f) => Math.abs(f.y) < f.d / 2).map((f) => ({ x1: f.x - f.d / 2, x2: f.x + f.d / 2 }));
  // intervalli di materiale (metà destra, poi specchio): da a/2 a W/2 con la quota alta della superficie
  const rompi = new Set<number>([D.a / 2, Wp / 2]);
  for (const c of cave) {
    rompi.add(c.x1);
    rompi.add(c.x2);
  }
  for (const f of foriTagliati) if (f.x1 >= 0) {
    rompi.add(f.x1);
    rompi.add(f.x2);
  }
  const xsR = [...rompi].filter((x) => x >= D.a / 2 && x <= Wp / 2).sort((p, q) => p - q);
  const pezzi: { x1: number; x2: number; zTop: number }[] = [];
  for (let i = 0; i < xsR.length - 1; i++) {
    const xa = xsR[i];
    const xb = xsR[i + 1];
    const xm = (xa + xb) / 2;
    if (foriTagliati.some((f) => xm > f.x1 && xm < f.x2)) continue;
    const cava = cave.find((c) => xm > c.x1 && xm < c.x2);
    pezzi.push({ x1: xa, x2: xb, zTop: cava ? -cava.prof : 0 });
  }
  // contorno a gradini per ogni tratto continuo, su entrambe le metà
  for (const segno of [1, -1]) {
    const tratti: (typeof pezzi)[] = [];
    for (const pz of pezzi) {
      const ult = tratti[tratti.length - 1];
      if (ult && Math.abs(ult[ult.length - 1].x2 - pz.x1) < 1e-6) ult.push(pz);
      else tratti.push([pz]);
    }
    for (const tr of tratti) {
      const sopra: P[] = [];
      for (const pz of tr) {
        sopra.push([SX(segno * pz.x1), SZ(pz.zTop)], [SX(segno * pz.x2), SZ(pz.zTop)]);
      }
      const contorno: P[] = [...sopra, [SX(segno * tr[tr.length - 1].x2), SZ(-t0)], [SX(segno * tr[0].x1), SZ(-t0)]];
      // tratteggio a 45° (linee x − z = cost. in carta), tagliato su ogni rettangolo
      for (const pz of tr) {
        const xa = Math.min(SX(segno * pz.x1), SX(segno * pz.x2));
        const xb = Math.max(SX(segno * pz.x1), SX(segno * pz.x2));
        const ya = SZ(pz.zTop);
        const yb = SZ(-t0);
        const passo = 1.4;
        for (let c = Math.ceil((xa + ya) / passo) * passo; c < xb + yb; c += passo) {
          // linea x + y = c (pendenza 45° in carta)
          const p1: P = [Math.max(xa, c - yb), 0];
          p1[1] = c - p1[0];
          const p2: P = [Math.min(xb, c - ya), 0];
          p2[1] = c - p2[0];
          if (p2[0] - p1[0] > 0.05) t.linea(p1, p2, 0.13, TRATTEGGIO);
        }
      }
      t.poli(contorno, { tratto: NERO, spessore: SP_SPESSA });
    }
  }
  // asse della sezione
  t.linea([sx0, SZ(0) - 4], [sx0, SZ(-t0) + 4], 0.18, NERO, ASSE);
  // quote della sezione: spessore a destra
  quotaV(t, SZ(0), SZ(-t0), SX(Wp / 2), SX(Wp / 2), SX(Wp / 2) + 8, num(t0));
  // sotto: apertura a e ingombro
  const ySotto = SZ(-t0);
  quotaH(t, SX(-D.a / 2), SX(D.a / 2), ySotto, ySotto, ySotto + 8, num(D.a));
  quotaH(t, SX(-Wp / 2), SX(Wp / 2), ySotto, ySotto, ySotto + 15, `${s.forma === "tonda" ? "Ø" : ""}${num(Wp)}`);
  // sopra: diametri delle cave (dall'interno verso l'esterno), una riga ciascuno
  const diam = cave
    .flatMap((c) => [c.x1, c.x2].map((x) => ({ x, rett: c.nome === "gola" && g?.tipo === "rett" })))
    .sort((p, q) => p.x - q.x);
  diam.forEach((q, i) => quotaH(t, SX(-q.x), SX(q.x), SZ(0), SZ(0), SZ(0) - 9 - i * 6.5, `${q.rett ? "" : "Ø"}${num(q.x * 2)}`));
  // profondità delle cave: quota verticale corta sulla metà sinistra, testo a sinistra
  // gola sulla metà sinistra, choke sulla destra: i due testi non si toccano mai
  cave.forEach((c, i) => {
    const xm = SX((c.nome === "choke" && cave.length > 1 ? 1 : -1) * ((c.x1 + c.x2) / 2));
    const xl = xm;
    const y1 = SZ(0);
    const y2 = SZ(-c.prof);
    t.linea([xl, y1 - 5], [xl, y2 + 5], SP_SOTTILE);
    freccia(t, [xl, y1], 0, 1);
    freccia(t, [xl, y2], 0, -1);
    t.testo(xl, y1 - 5.6, num(c.prof), PT_QUOTA, { allinea: "centro", fondo: true });
    void i;
  });
  // note della sezione
  let yn = Math.max(ySotto + 23, sezA.y + 60);
  const nota = (s1: string) => {
    yn = t.paragrafo(sezA.x + 4, yn, s1, 6.8, sezA.w - 8, { colore: NERO });
  };
  t.testo(sezA.x + 4, yn, "NOTE", 7, { grassetto: true, colore: GRIGIO });
  yn += 3.6;
  if (g?.tipo === "anello") nota(`Gola per guarnizione: Ø${num(g.dInt)} / Ø${num(g.dEst)}, profondità ${num(g.prof)}.`);
  if (g?.tipo === "rett") nota(`Gola per guarnizione rettangolare: interno ${num(g.intA)} × ${num(g.intB)}, esterno ${num(g.estA)} × ${num(g.estB)}, R${num(g.r)}, profondità ${num(g.prof)}.`);
  if (s.choke) nota(`Cava choke: Ø${num(s.choke.dInt)} / Ø${num(s.choke.dEst)}, profondità ${num(s.choke.prof)}.`);
  if (!g && !s.choke) nota("Flangia piana: senza gola e senza choke.");
  nota(`Apertura guida ${num(D.a)} × ${num(D.b)} (${D.wr}). Fori ${[...gruppi].map(([d, n]) => `${n} × Ø${d}`).join(" + ")}.`);
  nota("Spigoli vivi dove il disegno non dà smussi o raggi.");

  /* --- vista 3D nell'angolo in basso a sinistra --- */
  const v3 = { x: mar + 2, y: cart.y + 1, w: cart.x - mar - 4, h: cart.h - 2 };
  const rw = Math.min(v3.w, v3.h * (1240 / 880));
  const rh = rw * (880 / 1240);
  t.img(v3.x + (v3.w - rw) / 2, v3.y + (v3.h - rh) / 2, rw, rh, "render");
  t.testo(v3.x + 1.5, v3.y + 3.6, "VISTA 3D · non in scala", 6, { colore: GRIGIO });

  /* --- cartiglio ISO 7200 --- */
  const c = cart;
  t.rett(c.x, c.y, c.w, c.h, { tratto: NERO, spessore: SP_SPESSA, riempi: "#ffffff" });
  const sxW = 52;
  t.linea([c.x + sxW, c.y], [c.x + sxW, c.y + c.h], 0.3);
  t.img(c.x + 3, c.y + 3, sxW - 6, (sxW - 6) * (448 / 2400), "logo");
  t.testo(c.x + 3, c.y + 18.5, "DISEGNO TECNICO", 8.5, { grassetto: true, colore: ACCENTO });
  t.testo(c.x + 3, c.y + 22, "Technical drawing", 6.5, { colore: GRIGIO });
  t.paragrafo(c.x + 3, c.y + 30, `${AZIENDA} · Miradolo Terme (PV)`, 6, sxW - 6, { colore: GRIGIO });
  const rx = c.x + sxW;
  const rw2 = c.w - sxW;
  const righe = 4;
  const rh2 = c.h / righe;
  for (let i = 1; i < righe; i++) t.linea([rx, c.y + i * rh2], [c.x + c.w, c.y + i * rh2], 0.25);
  const casella = (x: number, y: number, w: number, etichetta: string, valore: string, o: { grande?: boolean } = {}) => {
    t.testo(x + 1.6, y + 3.1, etichetta, 5.4, { colore: GRIGIO });
    if (valore) t.testo(x + 1.6, y + 8.6, valore, o.grande ? 9.5 : 8, { grassetto: true });
  };
  const col = (y: number, cols: [number, string, string, boolean?][]) => {
    let x = rx;
    cols.forEach(([w, e, v, gr], i) => {
      if (i > 0) t.linea([x, y], [x, y + rh2], 0.25);
      casella(x, y, w, e, v, { grande: gr });
      x += w;
    });
  };
  col(c.y, [[rw2 * 0.62, "NOME PEZZO · Part name", D.nome, true], [rw2 * 0.38, "CODICE · Part code", D.id, true]]);
  col(c.y + rh2, [[rw2 * 0.24, "GUIDA · Waveguide", D.wr], [rw2 * 0.38, "MATERIALE · Material", ""], [rw2 * 0.38, "FINITURA · Finish", ""]]);
  // riga 3: quote in mm + tolleranze | simbolo di proiezione
  {
    const y = c.y + 2 * rh2;
    const w1 = rw2 * 0.62;
    t.testo(rx + 1.6, y + 3.1, "UNITÀ · Units", 5.4, { colore: GRIGIO });
    t.testo(rx + 1.6, y + 7.4, "Quote in mm", 8, { grassetto: true });
    t.testo(rx + 30, y + 7.4, "Tolleranze generali: ________", 7, {});
    t.linea([rx + w1, y], [rx + w1, y + rh2], 0.25);
    t.testo(rx + w1 + 1.6, y + 3.1, "PROIEZIONE · Projection", 5.4, { colore: GRIGIO });
    simboloProiezione(t, rx + w1 + 8, y + 7.2, 4.6);
    t.testo(rx + w1 + 24, y + 8.4, "ISO 5456-2", 6, { colore: GRIGIO });
  }
  col(c.y + 3 * rh2, [[rw2 * 0.24, "SCALA · Scale", sceltaScala[0]], [rw2 * 0.24, "DATA · Date", data], [rw2 * 0.14, "REV.", "0"], [rw2 * 0.38, "FOGLIO · Sheet", "1 / 1"]]);

  piede(t, W, H, mar);
  return { larghezza: W, altezza: H, titolo: `Disegno tecnico ${D.nome} (${D.id})`, primitive: t.p };
}

/* -------------------------------------------------------------- SCHEDA */

export function foglioScheda(D: DatiFlangiaPdf, data: string, qr: boolean[][]): Foglio {
  const W = 210;
  const H = 297;
  const t = new Tela();
  const mar = 15;
  const s = D.s;
  let y = 14;
  t.img(mar, y, 56, 56 * (448 / 2400), "logo");
  t.testo(W - mar, y + 4.5, "SCHEDA TECNICA", 9, { grassetto: true, allinea: "dx", colore: ACCENTO });
  t.testo(W - mar, y + 8.5, "Technical datasheet", 7, { allinea: "dx", colore: GRIGIO });
  y += 14;
  t.rett(mar, y, W - 2 * mar, 0.8, { riempi: ACCENTO });
  y += 11;
  t.testo(mar, y, D.nome, 20, { grassetto: true });
  y += 6.5;
  t.testo(mar, y, `Codice · Code  ${D.id}   ·   ${D.wr}   ·   ${D.norma}`, 9, { colore: GRIGIO });
  y += 5;
  // tabella dati IT / EN (prima misurata, poi il render prende lo spazio che resta)
  const stileIt = D.stile === "choke" ? "Choke (gola + cava choke)" : D.stile === "gola" ? "Con gola per guarnizione" : "Piana";
  const stileEn = D.stile === "choke" ? "Choke (groove + choke)" : D.stile === "gola" ? "Gasket groove" : "Flat (cover)";
  const g = s.gola;
  const fori = (() => {
    const gruppi = new Map<string, number>();
    for (const f of s.fori) gruppi.set(num(f.d), (gruppi.get(num(f.d)) ?? 0) + 1);
    const n = [...gruppi].map(([d, q]) => `${q} × Ø${d}`).join(" + ");
    return s.forma === "tonda" ? `${n} su Ø${num(s.cerchioFori)}` : `${n} · interassi ${num(s.interasseX)} × ${num(s.interasseY)}`;
  })();
  const righe: [string, string, string][] = [
    ["Guida", "Waveguide", `${D.wr} · apertura ${num(D.a)} × ${num(D.b)} mm`],
    ["Banda di frequenza", "Frequency band", D.banda ?? ""],
    ["Norma", "Standard", D.norma],
    ["Tipo", "Type", `${stileIt} · ${stileEn}`],
    ["Dimensioni", "Outline", s.forma === "tonda" ? `Ø${num(s.larghezza)} mm` : `${num(s.larghezza)} × ${num(s.altezza)} mm${s.raggioAngoli ? ` · R${num(s.raggioAngoli)}` : ""}`],
    ["Spessore", "Thickness", `${num(s.spessore)} mm`],
    ["Fori", "Holes", `${fori} mm`],
    ["Gola per guarnizione", "Gasket groove", g ? (g.tipo === "anello" ? `Ø${num(g.dInt)} / Ø${num(g.dEst)} · prof. ${num(g.prof)} mm` : `${num(g.intA)} × ${num(g.intB)} / ${num(g.estA)} × ${num(g.estB)} · prof. ${num(g.prof)} mm`) : "—"],
    ["Cava choke", "Choke groove", s.choke ? `Ø${num(s.choke.dInt)} / Ø${num(s.choke.dEst)} · prof. ${num(s.choke.prof)} mm` : "—"],
    ["Materiale", "Material", ""],
    ["Finiture disponibili", "Available finishes", `${D.finitureIt.join(", ")} (solo esterno)`],
    ["Prodotti compatibili", "Compatible products", D.prodotti.join(", ") || "—"],
    ["Altre flange " + D.wr, "Other " + D.wr + " flanges", D.sorelle.join(", ") || "—"],
  ];
  const colV = mar + 52;
  const wV = W - mar - colV;
  const PTV = 7.8;
  const tabella = (tt: Tela, y0: number): number => {
    let yy = y0;
    tt.testo(mar, yy, "DATI TECNICI", 9, { grassetto: true, colore: ACCENTO });
    tt.testo(mar + largo("DATI TECNICI", 9, true) + 2.5, yy, "Technical data", 8, { colore: GRIGIO });
    yy += 2.2;
    tt.linea([mar, yy], [W - mar, yy], 0.4, NERO);
    for (const [it, en, v] of righe) {
      yy += 4.1;
      tt.testo(mar, yy, it, PTV, { grassetto: true });
      const xEn = mar + largo(it, PTV, true) + 1.8;
      const enSotto = xEn + largo(en, 6.4) > colV - 2;
      tt.testo(enSotto ? mar : xEn, enSotto ? yy + 3.1 : yy, en, 6.4, { colore: GRIGIO });
      const passo = PTV * PT * 1.25;
      const yv = v ? tt.paragrafo(colV, yy, v, PTV, wV, { interlinea: 1.25 }) : yy + passo;
      yy = Math.max(yv - passo, enSotto ? yy + 3.1 : yy) + 2.1;
      tt.linea([mar, yy], [W - mar, yy], 0.15, GRIGIO_CHIARO);
    }
    return yy;
  };
  const altezzaTab = tabella(new Tela(), 0);
  const bh = 36;
  const by = H - 14 - bh - 3;
  const spazio = by - 14 - y - altezzaTab - 8;
  const rw = W - 2 * mar;
  const rh = Math.max(40, Math.min(rw * (880 / 1240) * 0.72, spazio));
  t.rett(mar, y, rw, rh, { riempi: FONDO_RENDER });
  const iw = rh * (1240 / 880);
  t.img(mar + (rw - iw) / 2, y, iw, rh, "render");
  y += rh + 7;
  y = tabella(t, y);
  y += 2;
  t.paragrafo(mar, y + 2.6, "Verniciatura (colore su richiesta): tutto il contorno esterno della flangia; la faccia frontale di accoppiamento resta senza vernice, mai all'interno. Painting (colour on request): the whole outer contour of the flange; the front mating face stays unpainted, never inside.", 6.8, W - 2 * mar, { colore: GRIGIO });

  // box preventivo
  t.rett(mar, by, W - 2 * mar, bh, { riempi: "#eef4fb", tratto: ACCENTO, spessore: 0.4 });
  t.rett(mar, by, 2.2, bh, { riempi: ACCENTO });
  t.testo(mar + 7, by + 9, "Richiedi un preventivo", 13, { grassetto: true });
  t.testo(mar + 7, by + 13.6, "Request a quote", 8.5, { colore: GRIGIO });
  t.testo(mar + 7, by + 21, "info@tecnolambro.it", 9.5, { grassetto: true, colore: ACCENTO });
  t.testo(mar + 7, by + 26, "+39 375 577 1084", 9.5, { grassetto: true });
  t.testo(mar + 7, by + 32, `Codice da citare · Part code: ${D.id}`, 7.5, { colore: GRIGIO });
  // QR
  const lato = bh - 8;
  const qx = W - mar - lato - 5;
  const qy = by + 4;
  const n = qr.length;
  const m = lato / (n + 2);
  t.rett(qx, qy, lato, lato, { riempi: "#ffffff" });
  for (let r = 0; r < n; r++) {
    let c0 = -1;
    for (let c = 0; c <= n; c++) {
      const scuro = c < n && qr[r][c];
      if (scuro && c0 < 0) c0 = c;
      if (!scuro && c0 >= 0) {
        t.rett(qx + m * (c0 + 1), qy + m * (r + 1), m * (c - c0) + 0.02, m + 0.02, { riempi: NERO });
        c0 = -1;
      }
    }
  }
  t.testo(qx - 3, by + 21, "Inquadra per la pagina", 7, { allinea: "dx", colore: GRIGIO });
  t.testo(qx - 3, by + 24.6, "del pezzo · Scan for the part page", 7, { allinea: "dx", colore: GRIGIO });
  t.testo(qx - 3, by + 30, D.url.replace("https://", ""), 7, { allinea: "dx", grassetto: true });

  t.testo(W - mar, by - 3, `Data · Date ${data} · Rev. 0`, 6.5, { allinea: "dx", colore: GRIGIO });
  t.linea([mar, H - 9.5], [W - mar, H - 9.5], 0.2, GRIGIO_CHIARO);
  t.testo(mar, H - 6, PIEDE, 6.1, { colore: GRIGIO });
  t.testo(mar, H - 3, PIEDE_NOTA, 6.1, { colore: GRIGIO, grassetto: true });
  return { larghezza: W, altezza: H, titolo: `Scheda tecnica ${D.nome} (${D.id})`, primitive: t.p };
}

/* ------------------------------------------------------------- scrittura */

function colore(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export interface ImmaginiPdf {
  logo?: Uint8Array; // PNG
  render?: Uint8Array; // JPEG
}

export async function foglioInPdf(f: Foglio, img: ImmaginiPdf, data: Date, soggetto: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(f.titolo);
  doc.setAuthor("Tecnolambro Microwave Components");
  doc.setSubject(soggetto);
  doc.setCreator("tecnolambro-site · npm run genera:pdf");
  doc.setProducer("pdf-lib");
  doc.setCreationDate(data);
  doc.setModificationDate(data);
  const normale = await doc.embedFont(StandardFonts.Helvetica);
  const grassetto = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo: PDFImage | null = img.logo ? await doc.embedPng(img.logo) : null;
  const render: PDFImage | null = img.render ? await doc.embedJpg(img.render) : null;
  const MM = 72 / 25.4;
  const page = doc.addPage([f.larghezza * MM, f.altezza * MM]);
  const Hpt = f.altezza * MM;
  for (const p of f.primitive) {
    if (p.t === "path") {
      if (p.punti.length < 2) continue;
      const d = `M ${p.punti.map(([x, y]) => `${(x * MM).toFixed(2)} ${(y * MM).toFixed(2)}`).join(" L ")}${p.chiuso ? " Z" : ""}`;
      page.drawSvgPath(d, {
        x: 0,
        y: Hpt,
        color: p.riempi ? colore(p.riempi) : undefined,
        borderColor: p.tratto ? colore(p.tratto) : undefined,
        borderWidth: p.tratto ? (p.spessore ?? 0.25) * MM : 0,
        borderDashArray: p.tratteggio?.map((v) => v * MM),
        borderLineCap: LineCapStyle.Round,
      });
    } else if (p.t === "img") {
      const im = p.chiave === "logo" ? logo : render;
      if (im) page.drawImage(im, { x: p.x * MM, y: Hpt - (p.y + p.h) * MM, width: p.w * MM, height: p.h * MM });
      else if (p.chiave === "logo") page.drawText("TECNOLAMBRO", { x: p.x * MM, y: Hpt - (p.y + p.h * 0.8) * MM, size: p.h * MM * 0.8, font: grassetto, color: colore(NERO) });
    } else {
      const font: PDFFont = p.grassetto ? grassetto : normale;
      const s = winAnsi(p.s);
      const w = font.widthOfTextAtSize(s, p.pt);
      const off = p.allinea === "centro" ? w / 2 : p.allinea === "dx" ? w : 0;
      const rad = ((p.ruota ?? 0) * Math.PI) / 180;
      const x = p.x * MM - off * Math.cos(rad);
      const y = Hpt - p.y * MM - off * Math.sin(rad);
      if (p.fondo) page.drawRectangle({ x: x - 1, y: y - p.pt * 0.25, width: w + 2, height: p.pt * 1.05, color: rgb(1, 1, 1), rotate: degrees(p.ruota ?? 0) });
      page.drawText(s, { x, y, size: p.pt, font, color: colore(p.colore ?? NERO), rotate: degrees(p.ruota ?? 0) });
    }
  }
  return doc.save({ useObjectStreams: true });
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Stesso foglio in SVG (anteprime di /dev/confronto). `img`: data URL di logo e render. */
export function foglioInSvg(f: Foglio, img: { logo?: string; render?: string }): string {
  const o: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${f.larghezza} ${f.altezza}" width="${f.larghezza * 4}" height="${f.altezza * 4}" font-family="Helvetica, Arial, sans-serif"><rect width="100%" height="100%" fill="#fff"/>`];
  for (const p of f.primitive) {
    if (p.t === "path") {
      const d = `M ${p.punti.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`).join(" L ")}${p.chiuso ? " Z" : ""}`;
      o.push(`<path d="${d}" fill="${p.riempi ?? "none"}" stroke="${p.tratto ?? "none"}" stroke-width="${p.spessore ?? 0.25}"${p.tratteggio ? ` stroke-dasharray="${p.tratteggio.join(" ")}"` : ""} stroke-linecap="round" stroke-linejoin="round"/>`);
    } else if (p.t === "img") {
      const src = p.chiave === "logo" ? img.logo : img.render;
      if (src) o.push(`<image x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" xlink:href="${src}" preserveAspectRatio="none"/>`);
    } else {
      const size = p.pt * PT;
      const anchor = p.allinea === "centro" ? "middle" : p.allinea === "dx" ? "end" : "start";
      const rot = p.ruota ? ` transform="rotate(${-p.ruota} ${p.x} ${p.y})"` : "";
      if (p.fondo) {
        const w = largo(p.s, p.pt, p.grassetto);
        const x0 = p.allinea === "centro" ? p.x - w / 2 : p.allinea === "dx" ? p.x - w : p.x;
        o.push(`<rect x="${x0 - 0.35}" y="${p.y - size * 0.8}" width="${w + 0.7}" height="${size * 1.05}" fill="#fff"${rot}/>`);
      }
      o.push(`<text x="${p.x}" y="${p.y}" font-size="${size.toFixed(3)}" fill="${p.colore ?? NERO}" text-anchor="${anchor}"${p.grassetto ? ' font-weight="700"' : ""}${rot}>${esc(p.s)}</text>`);
    }
  }
  o.push("</svg>");
  return o.join("");
}
