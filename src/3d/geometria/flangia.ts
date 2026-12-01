/**
 * Flangia generata dalle misure del tipo `Flangia` (contratto comune): forma, spessore, fori
 * sull'interasse, apertura della guida. Coordinate locali: faccia di accoppiamento nel piano z = 0
 * rivolta a +Z, corpo fino a z = −spessore; X = lato largo della guida, Y = lato stretto.
 *
 * ZONE (regola flange): faccia frontale = "faccia" (metallo lavorato, mai colore) · foro della guida =
 * "interno" (mai vernice) · bordo e retro = "esterno" (l'unica parte verniciabile) · fori delle viti =
 * "faccia" (lavorati dopo la finitura).
 *
 * Come si leggono i campi (un solo `lato` e un solo `interasse` per gruppo non bastano per le
 * rettangolari: le parti derivate sono elencate in `derivati`):
 *  - tonda: solo diametroEsterno; fori equidistanti sul cerchio di diametro `interasse`, a cavallo degli assi;
 *  - quadrata: lato;
 *  - rettangolare (standard CPR, PDR, UDR, CMR…): lato lungo = lato, lato corto = lato − (a − b);
 *  - fori di quadrate e rettangolari: gruppo 0 = fori sulle due file orizzontali (interasse = distanza
 *    tra le file), gruppo 1 = fori sulle due colonne verticali (interasse = distanza tra le colonne).
 *    Un gruppo solo da 4 fori = angoli di un quadrato di lato `interasse`.
 */
import * as THREE from "three";
import type { Flangia } from "@/data/types";
import type { SezioneWR } from "../tipi";
import { cerchio, rettangolo, Pezzo, type P2 } from "./maglia";

export type FormaFlangia = "tonda" | "quadrata" | "rettangolare";
export type Foro = { x: number; y: number; d: number };

export interface SchemaFlangia {
  forma: FormaFlangia;
  /** ingombro lungo X (lato largo della guida) e lungo Y */
  larghezza: number;
  altezza: number;
  spessore: number;
  fori: Foro[];
  /** distanza tra le due file orizzontali / tra le due colonne verticali (0 se non c'è) */
  interasseY: number;
  interasseX: number;
  /** tonda: diametro del cerchio dei fori */
  cerchioFori: number;
  /** quote NON presenti nei dati e ricavate qui */
  derivati: string[];
}

const RETTANGOLARI = /CPR|PDR|UDR|CMR|rett/i;
const LATI_FORO = 20;
const LATI_TONDA = 64;

export function schemaFlangia(fl: Flangia, sez: SezioneWR): SchemaFlangia {
  const derivati: string[] = [];
  const gruppi = fl.fori.filter((g) => g.diametro > 0);
  const base = { spessore: fl.spessore, derivati };

  if (fl.diametroEsterno && !fl.lato) {
    const fori: Foro[] = [];
    for (const g of gruppi) {
      for (let i = 0; i < g.n; i++) {
        const a = ((i + 0.5) / g.n) * Math.PI * 2;
        fori.push({ x: (Math.cos(a) * g.interasse) / 2, y: (Math.sin(a) * g.interasse) / 2, d: g.diametro });
      }
    }
    return { ...base, forma: "tonda", larghezza: fl.diametroEsterno, altezza: fl.diametroEsterno, fori, interasseX: 0, interasseY: 0, cerchioFori: gruppi[0]?.interasse ?? 0 };
  }

  const lato = fl.lato ?? fl.diametroEsterno ?? Math.max(sez.a, sez.b) * 2;
  if (!fl.lato) derivati.push("lato della flangia (mancano lato e diametro esterno)");
  const rett = RETTANGOLARI.test(fl.standard) || RETTANGOLARI.test(fl.id);
  const altezza = rett ? lato - (sez.a - sez.b) : lato;
  if (rett) derivati.push("lato corto = lato − (a − b)");

  const file = gruppi[0];
  const colonne = gruppi[1] ?? fl.fori[1];
  const interasseY = file?.interasse ?? 0;
  const interasseX = colonne?.interasse ?? interasseY;
  const fori: Foro[] = [];
  if (file) {
    const perFila = Math.max(1, Math.round(file.n / 2));
    const conAngoli = !colonne || colonne.n === 0;
    for (let i = 0; i < perFila; i++) {
      // con gli angoli: da −X/2 a +X/2 compresi; senza: fori intermedi equidistanti tra le due colonne
      const k = conAngoli ? (perFila === 1 ? 0.5 : i / (perFila - 1)) : (i + 1) / (perFila + 1);
      const x = (k - 0.5) * interasseX;
      fori.push({ x, y: interasseY / 2, d: file.diametro }, { x, y: -interasseY / 2, d: file.diametro });
    }
    if (!conAngoli) derivati.push("posizione dei fori lungo le file (equidistanti tra le colonne)");
  }
  if (colonne && colonne.n > 0) {
    const perColonna = Math.max(1, Math.round(colonne.n / 2));
    for (let i = 0; i < perColonna; i++) {
      const y = ((i + 1) / (perColonna + 1) - 0.5) * interasseY;
      fori.push({ x: interasseX / 2, y, d: colonne.diametro }, { x: -interasseX / 2, y, d: colonne.diametro });
    }
    derivati.push("posizione dei fori lungo le colonne (equidistanti tra le file)");
  }
  return { ...base, forma: rett ? "rettangolare" : "quadrata", larghezza: lato, altezza, fori, interasseX, interasseY, cerchioFori: 0 };
}

export function contornoFlangia(s: SchemaFlangia): P2[] {
  return s.forma === "tonda" ? cerchio(0, 0, s.larghezza / 2, LATI_TONDA) : rettangolo(s.larghezza, s.altezza);
}

/**
 * Aggiunge al pezzo la piastra della flangia. `apertura`: foro della guida (a × b).
 * `dueFacce`: anche il retro è una faccia di accoppiamento (spessori).
 */
export function aggiungiFlangia(pezzo: Pezzo, s: SchemaFlangia, apertura: { a: number; b: number }, opzioni: { spessore?: number; dueFacce?: boolean } = {}) {
  const t = opzioni.spessore ?? s.spessore;
  const contorno = contornoFlangia(s);
  const foroGuida = rettangolo(apertura.a, apertura.b);
  const viti = s.fori.map((f) => cerchio(f.x, f.y, f.d / 2, LATI_FORO));
  const z = (k: 0 | 1) => (k === 0 ? 0 : -t);
  const porta = (x: number, y: number, k: 0 | 1) => new THREE.Vector3(x, y, z(k));
  const nel = (nx: number, ny: number) => new THREE.Vector3(nx, ny, 0);

  pezzo.piano("faccia", contorno, [foroGuida, ...viti], (x, y) => new THREE.Vector3(x, y, 0), new THREE.Vector3(0, 0, 1));
  pezzo.piano(opzioni.dueFacce ? "faccia" : "esterno", contorno, [foroGuida, ...viti], (x, y) => new THREE.Vector3(x, y, -t), new THREE.Vector3(0, 0, -1));
  pezzo.parete("esterno", contorno, porta, nel, 1, s.forma === "tonda");
  pezzo.parete("interno", foroGuida, porta, nel, -1, false);
  for (const v of viti) pezzo.parete("faccia", v, porta, nel, -1, true);
}

/** Matrice che porta la flangia dalle coordinate locali a un estremo del percorso. `fuori` = normale della faccia. */
export function matriceFlangia(p: THREE.Vector3, v: THREE.Vector3, fuori: THREE.Vector3): THREE.Matrix4 {
  // base destrorsa (x, v, fuori): all'estremo B viene x = −u (i fori sono simmetrici, la forma non cambia)
  const x = new THREE.Vector3().crossVectors(v, fuori).normalize();
  return new THREE.Matrix4().makeBasis(x, v.clone().normalize(), fuori.clone().normalize()).setPosition(p);
}
