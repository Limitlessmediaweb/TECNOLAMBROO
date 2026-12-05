/**
 * Tipi interni del motore 3D (parte B). I tipi dei DATI sono quelli del contratto comune in
 * src/data/types.ts: qui c'è solo ciò che serve a geometria, quote, disegni e visore.
 *
 * Sistema di riferimento del pezzo (millimetri):
 *  - la faccia della flangia A è nel piano z = 0 e guarda verso +Z; il pezzo si sviluppa verso −Z;
 *  - X = lato largo della guida (a), Y = lato stretto (b).
 * Viste: «fronte» guarda la faccia della flangia A (camera su +Z), «lato» guarda da +X (si vede la
 * lunghezza e il lato b), «alto» guarda da +Y (lunghezza e lato a).
 */
import type * as THREE from "three";
import type { Flangia, Mm, OpzioneFinitura, Prodotto } from "@/data/types";

/** Sezione interna standard di una misura WR. */
export interface SezioneWR {
  wr: string;
  /** lato largo interno */
  a: Mm;
  /** lato stretto interno */
  b: Mm;
  /** spessore di parete della guida rigida */
  parete: Mm;
  /** la parete non era nei dati: è il valore nominale EIA (va negli avvisi) */
  pareteDerivata?: boolean;
}

/** Tutto ciò che il motore 3D legge dai dati (di prova oggi, veri domani). */
export interface Catalogo {
  prodotti: readonly Prodotto[];
  flange: readonly Flangia[];
  finiture: readonly OpzioneFinitura[];
  wr: readonly SezioneWR[];
}

/**
 * Le tre zone di ogni mesh.
 *  - interno: dove passa il segnale (pareti interne della guida, foro della flangia);
 *  - esterno: tutto ciò che si può verniciare;
 *  - faccia: faccia frontale di accoppiamento della flangia (e fori delle viti): resta metallo lavorato.
 */
export type Zona = "interno" | "esterno" | "faccia";

export type Vista = "iso" | "fronte" | "lato" | "alto";

/** Indice del materiale di ogni zona nei gruppi della geometria (3 = gomma di guaine e rivestimenti). */
export const ZONE: readonly Zona[] = ["interno", "esterno", "faccia"];
export const GRUPPO_GOMMA = 3;

/**
 * Un componente del pezzo (corpo, flangia A, flangia B…): UNA geometria con un gruppo per zona
 * (materialIndex 0 = interno, 1 = esterno, 2 = faccia, 3 = gomma), così ogni mesh ha le sue tre zone.
 */
export interface Parte {
  nome: string;
  ruolo: "corpo" | "flangia" | "accessorio";
  geometria: THREE.BufferGeometry;
}

type QuotaBase = {
  testo: string;
  /** viste ortogonali del disegno in cui la quota compare */
  viste: Exclude<Vista, "iso">[];
  /** compare anche nel visore 3D e nell'isometrica (predefinito sì) */
  in3d?: boolean;
};

/** Quota lineare tra due punti, spostata di `distanza` lungo `verso`. */
export type QuotaLineare = QuotaBase & { tipo: "lineare"; da: THREE.Vector3; a: THREE.Vector3; verso: THREE.Vector3; distanza: Mm };
/** Raggio: dal centro a un punto dell'arco. */
export type QuotaRaggio = QuotaBase & { tipo: "raggio"; centro: THREE.Vector3; punto: THREE.Vector3; /** normale al piano dell'arco */ asse: THREE.Vector3 };
/** Angolo tra due direzioni attorno a un centro. */
export type QuotaAngolo = QuotaBase & { tipo: "angolo"; centro: THREE.Vector3; dirDa: THREE.Vector3; dirA: THREE.Vector3; raggio: Mm };
/** Nota con freccia (es. «4× Ø4,3»). */
export type QuotaNota = QuotaBase & { tipo: "nota"; punto: THREE.Vector3; verso: THREE.Vector3; distanza: Mm };

export type Quota = QuotaLineare | QuotaRaggio | QuotaAngolo | QuotaNota;

export interface Modello {
  /** id del prodotto o `flangia:<id>` */
  id: string;
  nome: string;
  famiglia: string;
  wr: string;
  parti: Parte[];
  quote: Quota[];
  /** cose corrette o ignorate mentre si costruiva (es. verniciatura chiesta all'interno) */
  avvisi: string[];
  triangoli: number;
  /** asse della guida da flangia A a flangia B, campionato (solo resa: impulso luminoso dell'hero) */
  asse?: THREE.Vector3[];
}

/** Prefisso dell'id per aprire nel visore una flangia da sola: { prodottoId: "flangia:UG-39" }. */
export const PREFISSO_FLANGIA = "flangia:";
