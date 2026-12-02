/**
 * DATI DI PROVA (parte B). Flange standard più comuni, quote nominali in mm.
 * Fonte delle quote: SPINNER TD-00077 Issue G (già usata in src/data/flanges.ts) e MIL-DTL-3922.
 * I dati veri arrivano da src/data/flange.ts (parte A).
 *
 * COME IL 3D LEGGE UNA Flangia con i soli campi del contratto (vedi src/3d/geometria/flangia.ts, caso B,
 * e DUBBI-B.md):
 *  - solo `diametroEsterno`              → tonda; ogni gruppo di `fori` = n fori equidistanti sul cerchio
 *                                          di diametro `interasse`;
 *  - `lato`                              → quadrata di lato `lato`;
 *  - `lato` e id/standard CPR, PDR, UDR  → rettangolare: lato corto = `lato` (come nei dati della parte A),
 *                                          lato lungo = lato + (a − b);
 *  - fori di quadrate e rettangolari: gruppo 0 = fori sulle due file orizzontali, `interasse` = distanza
 *    tra le due file; gruppo 1 (facoltativo) = fori sulle due colonne verticali, `interasse` = distanza
 *    tra le due colonne. Un solo gruppo da 4 = i quattro fori agli angoli di un quadrato.
 * I dati veri della parte A hanno in più forma, latoB e semi-interassi E/F/G/H: il 3D usa quelli (caso A).
 */
import type { Flangia } from "@/data/types";

const SPINNER = "SPINNER TD-00077 Issue G (dato di prova)";

export const FLANGE: Flangia[] = [
  {
    id: "UG-599",
    nome: "UG-599/U",
    standard: "UG",
    perWR: ["WR-28"],
    lato: 19.05,
    spessore: 4.75,
    fori: [
      { n: 4, diametro: 2.95, interasse: 13.46 },
      { n: 0, diametro: 2.95, interasse: 12.7 },
    ],
    fonte: SPINNER,
  },
  {
    id: "UG-595",
    nome: "UG-595/U",
    standard: "UG",
    perWR: ["WR-42"],
    lato: 22.22,
    spessore: 4.78,
    fori: [
      { n: 4, diametro: 2.95, interasse: 17.02 },
      { n: 0, diametro: 2.95, interasse: 16.26 },
    ],
    fonte: SPINNER,
  },
  {
    id: "UG-419",
    nome: "UG-419/U",
    standard: "UG",
    perWR: ["WR-62"],
    lato: 33.35,
    spessore: 3.18,
    fori: [
      { n: 4, diametro: 3.66, interasse: 24.28 },
      { n: 0, diametro: 3.66, interasse: 25.24 },
    ],
    fonte: SPINNER,
  },
  {
    id: "UBR120",
    nome: "IEC-UBR 120",
    standard: "UBR",
    perWR: ["WR-75"],
    lato: 38.1,
    spessore: 4.1,
    fori: [
      { n: 4, diametro: 3.66, interasse: 28.5 },
      { n: 0, diametro: 3.66, interasse: 26.42 },
    ],
    fonte: SPINNER,
    daVerificare: ["diametro dei fori: nel documento manca per le IEC R120"],
  },
  {
    id: "UG-39",
    nome: "UG-39/U",
    standard: "UG",
    perWR: ["WR-90"],
    lato: 41.28,
    spessore: 4.06,
    fori: [
      { n: 4, diametro: 4.29, interasse: 32.52 },
      { n: 0, diametro: 4.29, interasse: 30.98 },
    ],
    fonte: SPINNER,
  },
  {
    id: "UBR100",
    nome: "IEC-UBR 100",
    standard: "UBR",
    perWR: ["WR-90"],
    lato: 41.4,
    spessore: 4.1,
    fori: [
      { n: 4, diametro: 4.17, interasse: 32.52 },
      { n: 0, diametro: 4.17, interasse: 30.98 },
    ],
    fonte: SPINNER,
  },
  {
    id: "CPR90F",
    nome: "CPR 90 F",
    standard: "CPR",
    perWR: ["WR-90"],
    lato: 40.48,
    spessore: 6.35,
    fori: [
      { n: 4, diametro: 4.29, interasse: 29.36 },
      { n: 4, diametro: 4.29, interasse: 42.06 },
    ],
    fonte: SPINNER,
    daVerificare: ["posizione dei fori intermedi lungo i lati: derivata, non è nel tipo Flangia"],
  },
  {
    id: "PDR100",
    nome: "IEC-PDR 100",
    standard: "PDR",
    perWR: ["WR-90"],
    lato: 40.5,
    spessore: 7.5,
    fori: [
      { n: 4, diametro: 4, interasse: 29.36 },
      { n: 4, diametro: 4, interasse: 42.06 },
    ],
    fonte: SPINNER,
    daVerificare: ["posizione dei fori intermedi lungo i lati: derivata, non è nel tipo Flangia"],
  },
  {
    id: "UG-51",
    nome: "UG-51/U",
    standard: "UG",
    perWR: ["WR-112"],
    lato: 47.63,
    spessore: 6.35,
    fori: [
      { n: 4, diametro: 4.29, interasse: 37.44 },
      { n: 0, diametro: 4.29, interasse: 34.34 },
    ],
    fonte: SPINNER,
  },
  {
    id: "CPR137G",
    nome: "CPR 137 G",
    standard: "CPR",
    perWR: ["WR-137"],
    lato: 49.21,
    spessore: 6.35,
    fori: [
      { n: 4, diametro: 5.03, interasse: 36.52 },
      { n: 4, diametro: 5.03, interasse: 55.58 },
    ],
    note: "con gola per la guarnizione (la gola non è nel modello)",
    fonte: SPINNER,
    daVerificare: ["posizione dei fori intermedi lungo i lati: derivata, non è nel tipo Flangia"],
  },
  {
    id: "UAR48",
    nome: "IEC-UAR 48",
    standard: "UAR",
    perWR: ["WR-187"],
    diametroEsterno: 92.2,
    spessore: 6.4,
    fori: [{ n: 8, diametro: 5, interasse: 82.55 }],
    fonte: SPINNER,
  },
  {
    id: "CPR229F",
    nome: "CPR 229 F",
    standard: "CPR",
    perWR: ["WR-229"],
    lato: 69.85,
    spessore: 9.65,
    fori: [
      { n: 6, diametro: 6.53, interasse: 53.34 },
      { n: 4, diametro: 6.53, interasse: 82.3 },
    ],
    fonte: SPINNER,
    daVerificare: ["posizione dei fori intermedi lungo i lati: derivata, non è nel tipo Flangia"],
  },
  {
    id: "UAR32",
    nome: "IEC-UAR 32",
    standard: "UAR",
    perWR: ["WR-284"],
    diametroEsterno: 134.9,
    spessore: 7.9,
    fori: [{ n: 8, diametro: 6.35, interasse: 120.65 }],
    fonte: SPINNER,
  },
];
