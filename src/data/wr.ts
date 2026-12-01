import type { Mm } from "./types";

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

const FONTE = "apex-pes.com, configuratore guide d'onda (wg-data.js, tabella delle misure), letto il 01/12/2026";

/** 25 misure, da WR-22 a WR-2300. */
export const WR: readonly SezioneWR[] = [
  { id: "WR-22", iec: "R400", wg: "WG23", a: 5.69, b: 2.845, parete: null, fMin: 33, fMax: 50, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-28", iec: "R320", wg: "WG22", a: 7.112, b: 3.556, parete: null, fMin: 26.5, fMax: 40, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-34", iec: "R260", wg: "WG21", a: 8.636, b: 4.318, parete: null, fMin: 22, fMax: 33, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-42", iec: "R220", wg: "WG20", a: 10.668, b: 4.318, parete: null, fMin: 18, fMax: 26.5, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-51", iec: "R180", wg: "WG19", a: 12.954, b: 6.477, parete: null, fMin: 15, fMax: 22, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-62", iec: "R140", wg: "WG18", a: 15.799, b: 7.899, parete: null, fMin: 12.4, fMax: 18, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-75", iec: "R120", wg: "WG17", a: 19.05, b: 9.525, parete: null, fMin: 10, fMax: 15, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-90", iec: "R100", wg: "WG16", a: 22.86, b: 10.16, parete: null, fMin: 8.2, fMax: 12.4, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-112", iec: "R84", wg: "WG15", a: 28.499, b: 12.624, parete: null, fMin: 7.05, fMax: 10, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-137", iec: "R70", wg: "WG14", a: 34.849, b: 15.799, parete: null, fMin: 5.85, fMax: 8.2, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-159", iec: "R58", wg: "WG13", a: 40.386, b: 20.193, parete: null, fMin: 4.9, fMax: 7.05, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-187", iec: "R48", wg: "WG12", a: 47.55, b: 22.15, parete: null, fMin: 3.95, fMax: 5.85, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-229", iec: "R40", wg: "WG11A", a: 58.17, b: 29.083, parete: null, fMin: 3.3, fMax: 4.9, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-284", iec: "R32", wg: "WG10", a: 72.136, b: 34.036, parete: null, fMin: 2.6, fMax: 3.95, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-340", iec: "R26", wg: "WG9A", a: 86.36, b: 43.18, parete: null, fMin: 2.2, fMax: 3.3, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-430", iec: "R22", wg: "WG8", a: 109.22, b: 54.61, parete: null, fMin: 1.7, fMax: 2.6, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-510", iec: "R18", wg: "WG7", a: 129.54, b: 64.77, parete: null, fMin: 1.45, fMax: 2.2, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-650", iec: "R14", wg: "WG6", a: 165.1, b: 82.55, parete: null, fMin: 1.12, fMax: 1.7, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-770", iec: "R12", wg: "WG5", a: 195.58, b: 97.79, parete: null, fMin: 0.96, fMax: 1.45, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-975", iec: "R9", wg: "WG4", a: 247.65, b: 123.83, parete: null, fMin: 0.75, fMax: 1.12, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-1150", iec: "R8", wg: "WG3", a: 292.1, b: 146.05, parete: null, fMin: 0.64, fMax: 0.96, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-1500", iec: "R6", wg: "WG2", a: 381, b: 190.5, parete: null, fMin: 0.49, fMax: 0.75, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-1800", iec: "R5", wg: "WG1", a: 457.2, b: 228.6, parete: null, fMin: 0.41, fMax: 0.625, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-2100", iec: "R4", wg: "WG0", a: 533.4, b: 266.7, parete: null, fMin: 0.35, fMax: 0.53, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
  { id: "WR-2300", iec: "R3", wg: "WG00", a: 584.2, b: 292.1, parete: null, fMin: 0.32, fMax: 0.49, fonte: FONTE, daVerificare: ["spessore parete: non pubblicato da Apex"] },
];

export const WR_BY_ID: ReadonlyMap<string, SezioneWR> = new Map(WR.map((w) => [w.id, w]));
