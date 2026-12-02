/**
 * QUOTE DAI NOSTRI DISEGNI (cartelle FLANGE TUTTE / FLANGE FLANGE FLANGE), una voce per flangia del catalogo
 * della parte A (stesso `id`). Quando una flangia è qui, il 3D, i PDF e le miniature usano QUESTE misure
 * (contorno, spessore, fori, gola per la guarnizione, cava choke) e non quelle della parte A.
 * Trascrizioni complete dei disegni: docs/disegni-interni/*.json. Dubbi: DUBBI-3D.md.
 *
 * Sistema: X = lato largo della guida (a), Y = lato stretto (b), mm. Nei disegni Flexiguide il lato a è
 * verticale: qui è già ruotato.
 *
 * Regola della gola rettangolare (PDR): sui Flexiguide il rettangolo quotato è l'ASSE della gola. Lo
 * dimostrano i nostri disegni «Flangia flex twist PDR 100» (gola 15,92×28,62 / 23,08×35,78, larghezza
 * 3,58) e «PDR 84» (19,02×34,92 / 26,18×42,08): l'asse coincide con 19,50×32,20 e 22,60×38,50 dei Flexiguide.
 * Dove la larghezza della gola non è certa (PDR 48, PDR 32, CPR 187 G, CPR 284 G) la gola NON è modellata.
 */

export type GruppoFori = {
  /** 4 = agli angoli di un rettangolo ia × ib; 6 = 3 per lato lungo (x = −ia/2, 0, +ia/2); n su cerchio se `cerchio` */
  n: number;
  d: number;
  ia?: number;
  ib?: number;
  cerchio?: number;
  nota?: string;
};

export type Gola =
  | { tipo: "anello"; dInt: number; dEst: number; prof: number }
  /** rettangolare: misure dei bordi interno ed esterno lungo a e b, raggio d'angolo del bordo esterno */
  | { tipo: "rett"; intA: number; intB: number; estA: number; estB: number; r: number; prof: number };

export type Choke = { dInt: number; dEst: number; prof: number };

/** Una quota letta sul disegno: nome, valore stampato, valore che il modello usa. */
export type QuotaFonte = { nome: string; disegno: string; modello: number | string };

export interface DisegnoFlangia {
  id: string;
  sigla: string;
  forma: "quadrata" | "rettangolare" | "tonda";
  /** ingombro lungo a (X) e lungo b (Y); tonda: diametro in `lungoA` */
  lungoA: number;
  lungoB: number;
  /** raggio degli angoli (rettangolari); 0 = non quotato, disegnato vivo */
  raggioAngoli: number;
  spessore: number;
  fori: GruppoFori[];
  gola?: Gola;
  choke?: Choke;
  fonte: { file: string; pagina: number; codice?: string; anteprima: string };
  /** altre fonti lette e confrontate */
  confronto?: { file: string; esito: string }[];
  quote: QuotaFonte[];
  /** scostamenti voluti tra disegno e modello, o cose non quotate */
  dubbi: string[];
}

const FX = "FLANGE TUTTE/Flange flexiguide/DISEGNI FLANGE";
const img = (codice: string) => `/api/dev-disegni/${codice}`;

/** gola rettangolare da asse + larghezza (regola sopra) */
const golaAsse = (asseA: number, asseB: number, larghezza: number, r: number, prof: number): Gola => ({
  tipo: "rett",
  intA: +(asseA - larghezza).toFixed(2),
  intB: +(asseB - larghezza).toFixed(2),
  estA: +(asseA + larghezza).toFixed(2),
  estB: +(asseB + larghezza).toFixed(2),
  r,
  prof,
});

/* ------------------------------------------------------------ WR-90 / R100 */
const quadra100 = { forma: "quadrata" as const, lungoA: 41.4, lungoB: 41.4, raggioAngoli: 0, spessore: 4.1 };
const SMUSSO = "angoli smussati sul disegno ma senza quota: nel modello sono vivi";
const qQuadra100 = (d: string): QuotaFonte[] => [
  { nome: "lato", disegno: "41,40 × 41,40", modello: "41,4 × 41,4" },
  { nome: "interasse fori (lungo a / lungo b)", disegno: "30,99 / 32,51", modello: "30,99 / 32,51" },
  { nome: "fori", disegno: d, modello: d },
  { nome: "spessore", disegno: "4,1", modello: 4.1 },
];
const rett100 = { forma: "rettangolare" as const, lungoA: 53.18, lungoB: 40.5 };

export const DISEGNI: readonly DisegnoFlangia[] = [
  {
    id: "UBR-100", sigla: "IEC-UBR 100", ...quadra100,
    fori: [{ n: 4, d: 4.17, ia: 30.99, ib: 32.51 }],
    fonte: { file: `${FX}/R100/16M[1] UBR 100.pdf`, pagina: 1, codice: "16M", anteprima: img("16M") },
    quote: qQuadra100("4 × Ø4,17"), dubbi: [SMUSSO],
  },
  {
    id: "PBR-100", sigla: "IEC-PBR 100", ...quadra100,
    fori: [{ n: 4, d: 4.17, ia: 30.99, ib: 32.51 }],
    gola: { tipo: "anello", dInt: 32.89, dEst: 39.39, prof: 1.7 },
    fonte: { file: `${FX}/R100/16K[1]PBR 100.pdf`, pagina: 1, codice: "16K", anteprima: img("16K") },
    quote: [...qQuadra100("4 × Ø4,17"), { nome: "gola guarnizione Ø int / Ø est", disegno: "Ø32,89 / Ø39,39", modello: "Ø32,89 / Ø39,39" }, { nome: "profondità gola", disegno: "1,7", modello: 1.7 }],
    dubbi: [SMUSSO],
  },
  {
    id: "CBR-100", sigla: "IEC-CBR 100", ...quadra100,
    fori: [{ n: 4, d: 4.17, ia: 30.99, ib: 32.51 }],
    gola: { tipo: "anello", dInt: 32.89, dEst: 39.39, prof: 1.7 },
    choke: { dInt: 25.78, dEst: 31.12, prof: 3.6 },
    fonte: { file: `${FX}/R100/16G[1]CBR CHOKE.pdf`, pagina: 1, codice: "16G", anteprima: img("16G") },
    quote: [...qQuadra100("4 × Ø4,17"), { nome: "gola guarnizione", disegno: "Ø32,89 / Ø39,39 prof. 1,7", modello: "Ø32,89 / Ø39,39 prof. 1,7" }, { nome: "cava choke Ø int / Ø est", disegno: "Ø25,78 / Ø31,12", modello: "Ø25,78 / Ø31,12" }, { nome: "profondità choke", disegno: "6,4 (oltre lo spessore: è nel codolo posteriore)", modello: 3.6 }],
    dubbi: [SMUSSO, "choke profonda 6,4 sul disegno ma il codolo posteriore non è quotato: nel modello la cava è fermata a 3,6 (spessore 4,1 − 0,5)"],
  },
  {
    id: "M3922-53-001", sigla: "UG-39/U", ...quadra100,
    fori: [{ n: 4, d: 4.29, ia: 30.99, ib: 32.51, nota: "passanti +0,08/0" }],
    fonte: { file: `${FX}/R100/16B[1].pdf`, pagina: 1, codice: "16B", anteprima: img("16B") },
    confronto: [{ file: "FLANGE TUTTE/FLANGE FLANGE FLANGE/FLANGE UG VARIE/flg_90cvr.pdf (ATM, pollici)", esito: "1,63 in = 41,40 · 1,280 in = 32,51 · 1,220 in = 30,99 · Ø0,169 in = 4,29: coincide" }],
    quote: qQuadra100("4 × Ø4,29"), dubbi: [SMUSSO],
  },
  {
    id: "M3922-59-006", sigla: "UG-40B/U", ...quadra100,
    fori: [{ n: 4, d: 4.17, ia: 30.99, ib: 32.51, nota: "8-32 UNC-2B filettati (Ø nominale come i C9)" }],
    gola: { tipo: "anello", dInt: 32.89, dEst: 39.39, prof: 1.7 },
    choke: { dInt: 25.78, dEst: 31.12, prof: 3.6 },
    fonte: { file: `${FX}/R100/16A[1].pdf`, pagina: 1, codice: "16A", anteprima: img("16A") },
    confronto: [{ file: "FLANGE TUTTE/FLANGE FLANGE FLANGE/FLANGE UG VARIE/flg_90choke.pdf (ATM 7251W, pollici)", esito: "choke Ø1,015/Ø1,225 in = 25,78/31,12 · prof. 0,265 in = 6,73 · gola Ø1,554 in = 39,47 (Flexiguide 39,39)" }],
    quote: [...qQuadra100("4 × 8-32 UNC-2B"), { nome: "gola guarnizione", disegno: "Ø32,89 / Ø39,39 prof. 1,7", modello: "Ø32,89 / Ø39,39 prof. 1,7" }, { nome: "cava choke", disegno: "Ø25,78 / Ø31,12 prof. 6,7 (ATM 0,265 in)", modello: "Ø25,78 / Ø31,12 prof. 3,6" }],
    dubbi: [SMUSSO, "foro filettato 8-32 UNC-2B disegnato con Ø4,17", "choke più profonda dello spessore (nel codolo, non quotato): fermata a 3,6", "gola Ø est: Flexiguide 39,39, ATM 1,554 in = 39,47 (ottone)"],
  },
  {
    id: "UDR-100", sigla: "IEC-UDR 100", ...rett100, raggioAngoli: 6, spessore: 7.5,
    fori: [{ n: 4, d: 4.0, ia: 42.06, ib: 15.88, nota: "C9 filettati" }, { n: 4, d: 4.0, ia: 15.88, ib: 29.36, nota: "C15 passanti" }],
    fonte: { file: `${FX}/R100/16L[1]UDR 100.pdf`, pagina: 1, codice: "16L", anteprima: img("16L") },
    confronto: [{ file: "FLANGE TUTTE/FLANGE FLANGE FLANGE/flange/Flangia flex twist UDR 100.pdf (Tecnolambro TLFGFT-100/01)", esito: "53,2 × 40,5, R6, spessore 7,5: coincide; passanti Ø4,5 contro Ø4,0" }],
    quote: [
      { nome: "ingombro", disegno: "53,18 (16L) · 53,2 × 40,5 (flex twist)", modello: "53,18 × 40,5" },
      { nome: "fori C9 (interasse a / b)", disegno: "4 × Ø4,0 · 42,06 / 15,88", modello: "42,06 / 15,88" },
      { nome: "fori C15", disegno: "4 × Ø4,0 · 15,88 / 29,36", modello: "15,88 / 29,36" },
      { nome: "raggio angoli", disegno: "R6 (flex twist)", modello: 6 },
      { nome: "spessore", disegno: "7,5", modello: 7.5 },
    ],
    dubbi: ["lato corto 40,50 non stampato su 16L: preso dal flex twist Tecnolambro", "fori passanti: Ø4,0 (Flexiguide) o Ø4,5 (Tecnolambro flex twist)? nel modello Ø4,0"],
  },
  {
    id: "PDR-100", sigla: "IEC-PDR 100", ...rett100, raggioAngoli: 6, spessore: 7.5,
    fori: [{ n: 4, d: 4.0, ia: 42.06, ib: 15.88, nota: "C9 filettati" }, { n: 4, d: 4.0, ia: 15.88, ib: 29.36, nota: "C15 passanti" }],
    gola: { tipo: "rett", intA: 28.62, intB: 15.92, estA: 35.78, estB: 23.08, r: 3.3, prof: 3.9 },
    fonte: { file: `${FX}/R100/16H[1]PDR.pdf`, pagina: 1, codice: "16H", anteprima: img("16H") },
    confronto: [{ file: "FLANGE TUTTE/FLANGE FLANGE FLANGE/flange/Flangia flex twist PDR 100.pdf (Tecnolambro TLFGFT-100/01P)", esito: "gola 15,92×28,62 / 23,08×35,78, asse 19,50×32,20 = Flexiguide; prof. 3,9 e spessore 7,5 coincidono" }],
    quote: [
      { nome: "ingombro", disegno: "53,18 × 40,50", modello: "53,18 × 40,5" },
      { nome: "fori C9 / C15", disegno: "Ø4,0 · 42,06×15,88 / 15,88×29,36", modello: "42,06×15,88 / 15,88×29,36" },
      { nome: "gola: asse", disegno: "32,20 × 19,50 R3,3", modello: "32,20 × 19,50" },
      { nome: "gola: bordi int / est", disegno: "28,62×15,92 / 35,78×23,08 (flex twist)", modello: "28,62×15,92 / 35,78×23,08" },
      { nome: "profondità gola", disegno: "3,9", modello: 3.9 },
      { nome: "spessore", disegno: "7,5", modello: 7.5 },
    ],
    dubbi: ["fori passanti Ø4,0 (Flexiguide) o Ø4,5 (flex twist Tecnolambro)", "R3,3 è il raggio dell'asse; nel modello è sul bordo esterno"],
  },
  {
    id: "CPR-90-G", sigla: "CPR 90 G", ...rett100, raggioAngoli: 6.35, spessore: 6.35,
    fori: [{ n: 4, d: 4.3, ia: 42.06, ib: 15.89 }, { n: 4, d: 4.3, ia: 15.88, ib: 29.36 }],
    gola: { tipo: "rett", intA: 28.55, intB: 15.85, estA: 35.71, estB: 23.01, r: 1.78, prof: 1.0 },
    fonte: { file: `${FX}/R100/16C[1] CPR G.pdf`, pagina: 1, codice: "16C", anteprima: img("16C") },
    confronto: [{ file: "FLANGE TUTTE/CPR90G FLEXTWIST.pdf (Tecnolambro)", esito: "53,2 × 40,5, R6,35, foro Ø4,3, spessore 6,35, gola 28,55×15,92 / 35,78×23,01 R1,78 larghezza 3,58, prof. 1: coincide entro 0,07" }],
    quote: [
      { nome: "ingombro", disegno: "53,18 × 40,50", modello: "53,18 × 40,5" },
      { nome: "fori", disegno: "8 × Ø4,3 · 42,06×15,89 / 15,88×29,36", modello: "42,06×15,89 / 15,88×29,36" },
      { nome: "gola int / est", disegno: "28,55×15,85 / 35,71×23,01", modello: "28,55×15,85 / 35,71×23,01" },
      { nome: "profondità gola", disegno: "1,0", modello: 1 },
      { nome: "raggio angoli", disegno: "R6,35 (flex twist)", modello: 6.35 },
      { nome: "spessore", disegno: "6,35", modello: 6.35 },
    ],
    dubbi: ["15,85 / 15,89 / 15,88 su quote vicine (16C); flex twist: 15,92 e 35,78"],
  },
  {
    id: "CPR-90-F", sigla: "CPR 90 F", ...rett100, raggioAngoli: 6.35, spessore: 6.35,
    fori: [{ n: 4, d: 4.3, ia: 42.06, ib: 15.89 }, { n: 4, d: 4.3, ia: 15.88, ib: 29.36 }],
    fonte: { file: `${FX}/R100/16D[1]CPR F.pdf`, pagina: 1, codice: "16D", anteprima: img("16D") },
    quote: [
      { nome: "ingombro", disegno: "53,18 × 40,50", modello: "53,18 × 40,5" },
      { nome: "fori", disegno: "8 × Ø4,3", modello: "8 × Ø4,3" },
      { nome: "spessore", disegno: "6,35", modello: 6.35 },
    ],
    dubbi: ["raggio angoli non quotato su 16D: preso R6,35 dal CPR 90 G flex twist"],
  },

  /* ------------------------------------------------------------ WR-112 / R84 */
  ...(["UBR-84", "PBR-84", "CBR-84"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UBR 84", "IEC-PBR 84", "IEC-CBR 84"][i], forma: "quadrata", lungoA: 47.63, lungoB: 47.63, raggioAngoli: 0, spessore: 6.4,
    fori: [{ n: 4, d: 4.17, ia: 34.34, ib: 37.44 }],
    gola: i ? { tipo: "anello", dInt: 39.7, dEst: 45.7, prof: 2.1 } : undefined,
    choke: i === 2 ? { dInt: 32.3, dEst: 38.0, prof: 5.9 } : undefined,
    fonte: { file: `${FX}/R84/${["15M[1].pdf", "15K[1]pbr 84.pdf", "15G[1].pdf"][i]}`, pagina: 1, codice: ["15M", "15K", "15G"][i], anteprima: img(["15M", "15K", "15G"][i]) },
    quote: [
      { nome: "lato", disegno: "47,63", modello: 47.63 },
      { nome: "interasse fori (a / b)", disegno: "34,34 / 37,44", modello: "34,34 / 37,44" },
      { nome: "fori", disegno: "4 × Ø4,17", modello: "4 × Ø4,17" },
      { nome: "spessore", disegno: "6,4", modello: 6.4 },
      ...(i ? [{ nome: "gola", disegno: "Ø39,7 / Ø45,7 prof. 2,1", modello: "Ø39,7 / Ø45,7 prof. 2,1" }] : []),
      ...(i === 2 ? [{ nome: "choke", disegno: "Ø32,3 / Ø38,0 prof. 8,8?", modello: "Ø32,3 / Ø38,0 prof. 5,9" }] : []),
    ],
    dubbi: [SMUSSO, ...(i === 2 ? ["CBR 84: i 4 cerchi Ø32,3 / 38,0 / 39,7 / 45,7 non sono assegnati; gola = coppia del PBR 84 (39,7/45,7), choke = l'altra", "quote 8,8 e 2,1 in sezione senza riferimento: choke fermata a 5,9 (spessore − 0,5)"] : [])],
  })),
  ...(["M3922-53-002", "M3922-59-007"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["UG-51/U", "UG-52B/U"][i], forma: "quadrata", lungoA: 47.63, lungoB: 47.63, raggioAngoli: 0, spessore: 6.4,
    fori: [{ n: 4, d: i ? 4.17 : 4.3, ia: 34.34, ib: 37.44, nota: i ? "8-32 UNC-2B filettati" : "passanti" }],
    gola: i ? { tipo: "anello", dInt: 39.7, dEst: 45.7, prof: 1.8 } : undefined,
    choke: i ? { dInt: 32.3, dEst: 38.0, prof: 5.9 } : undefined,
    fonte: { file: `${FX}/R84/${["15B[1].pdf", "15A[1].pdf"][i]}`, pagina: 1, codice: ["15B", "15A"][i], anteprima: img(["15B", "15A"][i]) },
    confronto: i ? [{ file: "FLANGE TUTTE/FLANGE FLANGE FLANGE/FLANGE UG VARIE/flg_112choke.pdf (ATM 7243W, pollici)", esito: "1,88 in = 47,75 (Flexiguide 47,63) · choke Ø1,270/Ø1,495 in = 32,26/37,97 · gola Ø1,802 in = 45,77 · prof. choke 0,345 in = 8,76" }] : undefined,
    quote: [
      { nome: "lato", disegno: "47,63", modello: 47.63 },
      { nome: "interasse fori (a / b)", disegno: "34,34 / 37,44", modello: "34,34 / 37,44" },
      { nome: "fori", disegno: i ? "4 × 8-32 UNC-2B" : "4 × Ø4,3", modello: i ? "4 × Ø4,17" : "4 × Ø4,3" },
      { nome: "spessore", disegno: "6,4", modello: 6.4 },
      ...(i ? [{ nome: "gola / choke", disegno: "Ø39,7/45,7 · Ø32,3/38,0", modello: "Ø39,7/45,7 prof. 1,8 · Ø32,3/38,0 prof. 5,9" }] : []),
    ],
    dubbi: [SMUSSO, ...(i ? ["choke: profondità 8,4 / 8,76 (ATM) nel codolo non quotato, fermata a 5,9", "lato: Flexiguide 47,63, ATM 1,88 in = 47,75"] : [])],
  })),
  ...(["UDR-84", "PDR-84"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UDR 84", "IEC-PDR 84"][i], forma: "rettangolare", lungoA: 63.5, lungoB: 44.5, raggioAngoli: 6, spessore: 7.5,
    fori: [{ n: 4, d: 4.0, ia: 48.42, ib: 15.87, nota: "C9" }, { n: 4, d: 4.0, ia: 19.04, ib: 32.54, nota: "C15" }],
    gola: i ? golaAsse(38.5, 22.6, 3.58, 3.3, 3.9) : undefined,
    fonte: { file: `${FX}/R84/${["15L[1].pdf", "15H[1].pdf"][i]}`, pagina: 1, codice: ["15L", "15H"][i], anteprima: img(["15L", "15H"][i]) },
    confronto: [{ file: `FLANGE TUTTE/FLANGE FLANGE FLANGE/flange/Flangia flex twist ${["UDR84", "PDR 84"][i]}.pdf (Tecnolambro)`, esito: i ? "gola 34,92×19,02 / 42,08×26,18 = asse 38,50×22,60 ± 3,58: coincide; R6; prof. 3,9" : "63,50 × 44,50, R6, 7,5: coincide; passanti Ø4,5" }],
    quote: [
      { nome: "ingombro", disegno: "63,50 × 44,50", modello: "63,5 × 44,5" },
      { nome: "fori C9 / C15", disegno: "Ø4,0 · 48,42×15,87 / 19,04×32,54", modello: "48,42×15,87 / 19,04×32,54" },
      { nome: "spessore", disegno: "7,5", modello: 7.5 },
      { nome: "raggio angoli", disegno: "R6 (flex twist)", modello: 6 },
      ...(i ? [{ nome: "gola int / est", disegno: "34,92×19,02 / 42,08×26,18 · prof. 3,9", modello: "34,92×19,02 / 42,08×26,18 · 3,9" }] : []),
    ],
    dubbi: ["fori passanti Ø4,0 (Flexiguide) o Ø4,5 (flex twist Tecnolambro)"],
  })),
  ...(["CPR-112-F", "CPR-112-G"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["CPR 112 F", "CPR 112 G"][i], forma: "rettangolare", lungoA: 63.5, lungoB: 44.5, raggioAngoli: 0, spessore: i ? 6.4 : 5.7,
    fori: [{ n: 4, d: 4.3, ia: 48.42, ib: 15.87 }, { n: 4, d: 4.3, ia: 19.04, ib: 32.54 }],
    gola: i ? { tipo: "rett", intA: 34.85, intB: 18.97, estA: 42.01, estB: 26.13, r: 1.8, prof: 1.0 } : undefined,
    fonte: { file: `${FX}/R84/${["15D[1].pdf", "15C[1].pdf"][i]}`, pagina: 1, codice: ["15D", "15C"][i], anteprima: img(["15D", "15C"][i]) },
    quote: [
      { nome: "ingombro", disegno: "63,50 × 44,50", modello: "63,5 × 44,5" },
      { nome: "fori", disegno: "8 × Ø4,3", modello: "8 × Ø4,3" },
      { nome: "spessore", disegno: i ? "6,4" : "5,7", modello: i ? 6.4 : 5.7 },
      ...(i ? [{ nome: "gola int / est", disegno: "34,85×18,97 / 42,01×26,13 R1,8 prof. 1,0", modello: "34,85×18,97 / 42,01×26,13 · 1,0" }] : []),
    ],
    dubbi: ["angoli raggiati ma raggio non quotato: vivi nel modello", ...(i ? [] : ["spessore 5,7 per la F e 6,4 per la G: da confermare"])],
  })),

  /* ------------------------------------------------------------ WR-137 / R70 */
  ...(["UDR-70", "PDR-70"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UDR 70", "IEC-PDR 70"][i], forma: "rettangolare", lungoA: 68.3, lungoB: 49.2, raggioAngoli: 6, spessore: 10,
    fori: [{ n: 4, d: 5.0, ia: 55.58, ib: 15.88, nota: "B9" }, { n: 4, d: 5.0, ia: 22.22, ib: 36.52, nota: "B15" }],
    gola: i ? golaAsse(44.8, 25.8, 3.58, 3.3, 3.9) : undefined,
    fonte: { file: `${FX}/R70/${["14L[1].pdf", "14H[1].pdf"][i]}`, pagina: 1, codice: ["14L", "14H"][i], anteprima: img(["14L", "14H"][i]) },
    confronto: [{ file: "FLANGE TUTTE/Flange Flex twist/R70/UDR 70 PDR70.pdf (Tecnolambro TLFGFT-70)", esito: "68,30 × 49,20, R6, 10,0, prof. 3,9: coincide; fori alti/bassi Ø5,5" }],
    quote: [
      { nome: "ingombro", disegno: "68,30 × 49,2", modello: "68,3 × 49,2" },
      { nome: "fori B9 / B15", disegno: "Ø5,0 · 55,58×15,88 / 22,22×36,52", modello: "55,58×15,88 / 22,22×36,52" },
      { nome: "spessore", disegno: "10,0", modello: 10 },
      ...(i ? [{ nome: "gola: asse", disegno: "44,80 × 25,80 R3,3 prof. 3,9", modello: "41,22×22,22 / 48,38×29,38 · 3,9" }] : []),
    ],
    dubbi: ["fori Ø5,0 (Flexiguide) o Ø5,5 (flex twist Tecnolambro)", ...(i ? ["larghezza gola 3,58 presa per analogia con PDR 100/84 (il flex twist PDR 70 ha 41,22 e 48,38 = asse 44,80 ± 3,58: coincide)"] : [])],
  })),
  ...(["CPR-137-F", "CPR-137-G"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["CPR 137 F", "CPR 137 G"][i], forma: "rettangolare", lungoA: 68.3, lungoB: 49.2, raggioAngoli: 6.35, spessore: 9.0,
    fori: [{ n: 4, d: 5.0, ia: 55.58, ib: 15.88 }, { n: 4, d: 5.0, ia: 22.22, ib: 36.52 }],
    gola: i ? { tipo: "rett", intA: 41.2, intB: 22.15, estA: 48.36, estB: 29.31, r: 1.8, prof: 1.0 } : undefined,
    fonte: { file: `${FX}/R70/${["14D[1].pdf", "14C[1].pdf"][i]}`, pagina: 1, codice: ["14D", "14C"][i], anteprima: img(["14D", "14C"][i]) },
    confronto: [{ file: "FLANGE TUTTE/Flange rigida/R70/CPR 137 G-F.pdf (Tecnolambro 18/05/2012)", esito: "49,30 contro 49,2 · spessore 6,35 contro 9,0 · R6,35 · gola 41,20×22,15 / 48,36×29,31 R1,8 prof. 1,01" }],
    quote: [
      { nome: "ingombro", disegno: "68,30 × 49,2 (Tecnolambro 49,30)", modello: "68,3 × 49,2" },
      { nome: "fori", disegno: "8 × Ø5,0", modello: "8 × Ø5,0" },
      { nome: "spessore", disegno: "9,0 (Tecnolambro 6,35)", modello: 9 },
      ...(i ? [{ nome: "gola int / est", disegno: "41,20×22,15 / 48,36×29,31 R1,8 prof. 1,0", modello: "41,2×22,15 / 48,36×29,31 · 1,0" }] : []),
    ],
    dubbi: ["spessore: Flexiguide 9,0, disegno Tecnolambro 6,35 — quale usiamo?", "lato corto 49,2 o 49,30"],
  })),
  ...(["UAR-70", "PAR-70", "CAR-70"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UAR 70", "IEC-PAR 70", "IEC-CAR 70"][i], forma: "tonda", lungoA: 79.5, lungoB: 79.5, raggioAngoli: 0, spessore: 6.4,
    fori: [{ n: 6, d: 5.0, cerchio: 69.85 }],
    gola: i === 1 ? { tipo: "anello", dInt: 51.1, dEst: 60.6, prof: 2.9 } : i === 2 ? { tipo: "anello", dInt: 51.1, dEst: 60.6, prof: 2.6 } : undefined,
    choke: i === 2 ? { dInt: 40.59, dEst: 47.24, prof: 5.9 } : undefined,
    fonte: { file: `${FX}/R70/${["14Q[1].pdf", "14R[1].pdf", "14W[1].pdf"][i]}`, pagina: 1, codice: ["14Q", "14R", "14W"][i], anteprima: img(["14Q", "14R", "14W"][i]) },
    quote: [
      { nome: "diametro", disegno: "Ø79,5", modello: 79.5 },
      { nome: "fori", disegno: "6 × Ø5,0 su Ø69,85 a 60°", modello: "6 × Ø5,0 su Ø69,85" },
      { nome: "spessore", disegno: "6,4", modello: 6.4 },
      ...(i ? [{ nome: "gola", disegno: i === 1 ? "Ø51,1 / Ø60,6 prof. 2,9" : "cerchi Ø40,59/47,24 e Ø51,1/60,6", modello: i === 1 ? "Ø51,1 / Ø60,6 · 2,9" : "gola Ø51,1/60,6 · choke Ø40,59/47,24" }] : []),
    ],
    dubbi: i === 2 ? ["CAR 70: il disegnatore della trascrizione aveva letto choke = esterna; io uso choke = coppia interna (più vicina alla guida, come in CBR) e gola = Ø51,1/60,6 (la gola del PAR 70) — DA CONFERMARE", "profondità choke 10,3 nel codolo (altezza totale 12,6): fermata a 5,9", "profondità gola 2,6 (CAR) contro 2,9 (PAR)"] : [],
  })),

  /* ------------------------------------------------------------ WR-187 / R48 */
  ...(["UDR-48", "CPR-187-F"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UDR 48", "CPR 187 F"][i], forma: "rettangolare", lungoA: 88.9, lungoB: 63.5, raggioAngoli: 0, spessore: i ? 9.35 : 10,
    fori: [{ n: 4, d: i ? 6.53 : 6.35, ia: 71.82, ib: 22.22 }, { n: 4, d: i ? 6.53 : 6.35, ia: 28.58, ib: 46.44 }],
    fonte: { file: `${FX}/R48/${["UDR48.pdf", "CPR187F.pdf"][i]}`, pagina: 1, codice: ["12L", "12D"][i], anteprima: img(["UDR48", "CPR187F"][i]) },
    quote: [
      { nome: "ingombro", disegno: "88,90 × 63,50", modello: "88,9 × 63,5" },
      { nome: "fori", disegno: i ? "8 × Ø6,53 · 71,82×22,22 / 28,58×46,44" : "8 × Ø6,35 · 71,82×22,22 / 28,58×46,44", modello: "uguale" },
      { nome: "spessore", disegno: i ? "9,35" : "10,0", modello: i ? 9.35 : 10 },
    ],
    dubbi: ["raggio angoli non quotato: vivi nel modello"],
  })),
  ...(["PDR-48", "CPR-187-G"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-PDR 48", "CPR 187 G"][i], forma: "rettangolare", lungoA: 88.9, lungoB: 63.5, raggioAngoli: 0, spessore: i ? 9.35 : 10,
    fori: [{ n: 4, d: i ? 6.53 : 6.35, ia: 71.82, ib: 22.22 }, { n: 4, d: i ? 6.53 : 6.35, ia: 28.58, ib: 46.44 }],
    gola: i ? undefined : golaAsse(58.7, 33.3, 4.8, 3.9, 3.9),
    fonte: { file: `${FX}/R48/${["PDR48.pdf", "CPR187G.pdf"][i]}`, pagina: 1, codice: ["12H", "12C"][i], anteprima: img(["PDR48", "CPR187G"][i]) },
    confronto: i ? [{ file: "FLANGE TUTTE/CPR187G flange 161222.pdf (Continental Microwave DS-553, pollici)", esito: "interassi 2,828 / 1,828 in = 71,83 / 46,43: coincidono; gola non leggibile con certezza" }] : [{ file: "DATASHEET Guarnizioni/Tabella generale PDR NORMATIVA IEC.pdf (Tecnolambro TLG-032÷330/07)", esito: "guarnizione PDR-048: asse 58,67 × 33,4, sezione 4,72, R3,91 → gola asse 58,70 × 33,30 larga 4,8 (Flexiguide «4.8 CONST.»): coincide" }],
    quote: [
      { nome: "ingombro", disegno: "88,90 × 63,50", modello: "88,9 × 63,5" },
      { nome: "spessore", disegno: i ? "9,35" : "10,0", modello: i ? 9.35 : 10 },
      { nome: "gola", disegno: i ? "53,90 × 28,50 · 4,8 / 2,4 CONST. · prof. 1,4" : "asse 58,70 × 33,30 R3,9 · 4,8 CONST. · prof. 3,9", modello: i ? "NON modellata" : "53,9×28,5 / 63,5×38,1 · 3,9" },
    ],
    dubbi: i ? ["CPR 187 G: non si sa se 53,90 × 28,50 sia asse, bordo interno o esterno della gola, e quale CONST. sia la larghezza: gola non modellata"] : ["raggio angoli esterni non quotato: vivi", "larghezza gola 4,8 dalla quota CONST. confermata dalla tabella guarnizioni Tecnolambro (sezione 4,72)"],
  })),
  ...(["UAR-48", "PAR-48", "CAR-48"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UAR 48", "IEC-PAR 48", "IEC-CAR 48"][i], forma: "tonda", lungoA: 92.2, lungoB: 92.2, raggioAngoli: 0, spessore: 6.4,
    fori: [{ n: 8, d: 5.0, cerchio: 82.55, nota: "4 B9 + 4 B15" }],
    gola: i ? { tipo: "anello", dInt: 68.2, dEst: 76.2, prof: 2.9 } : undefined,
    fonte: { file: `${FX}/R48/${["UAR48.pdf", "PAR48.pdf", "CAR48.pdf"][i]}`, pagina: 1, codice: ["12Q", "12R", "12W"][i], anteprima: img(["UAR48", "PAR48", "CAR48"][i]) },
    quote: [
      { nome: "diametro", disegno: "Ø92,2", modello: 92.2 },
      { nome: "fori", disegno: "8 × Ø5,0 su Ø82,55", modello: "8 × Ø5,0 su Ø82,55" },
      { nome: "spessore", disegno: "6,4", modello: 6.4 },
      ...(i ? [{ nome: "gola", disegno: "Ø68,2 / Ø76,2 prof. 2,9", modello: "Ø68,2 / Ø76,2 · 2,9" }] : []),
      ...(i === 2 ? [{ nome: "choke", disegno: "Ø55,6 (quotato due volte) prof. 14,5", modello: "NON modellata" }] : []),
    ],
    dubbi: i === 2 ? ["CAR 48: della choke c'è un solo diametro (Ø55,6 ripetuto): non modellata"] : [],
  })),
  {
    id: "M3922-62-002", sigla: "UG-148C/U", forma: "tonda", lungoA: 92.08, lungoB: 92.08, raggioAngoli: 0, spessore: 6.35,
    fori: [{ n: 8, d: 4.83, cerchio: 82.55, nota: "#10-32 filettati" }],
    gola: { tipo: "anello", dInt: 68.14, dEst: 76.68, prof: 2.1 },
    choke: { dInt: 55.63, dEst: 64.92, prof: 5.85 },
    fonte: { file: `${FX}/R48/UG148CU.pdf`, pagina: 1, codice: "12A", anteprima: img("UG148CU") },
    confronto: [{ file: "FLANGE TUTTE/flg_187choke.pdf (ATM DWG 7233W, pollici)", esito: "Ø3,63 in = 92,2 · B.C. 3,250 in = 82,55 · choke Ø2,190/2,556 in = 55,63/64,92 · gola Ø3,019 in = 76,68 · prof. choke 0,570 in = 14,48: coincide" }],
    quote: [
      { nome: "diametro", disegno: "Ø92,08 (ATM 3,63 in = 92,2)", modello: 92.08 },
      { nome: "fori", disegno: "8 × 0,190-32 / #10-32 su Ø82,55", modello: "8 × Ø4,83 su Ø82,55" },
      { nome: "gola", disegno: "Ø76,68 esterno, larghezza 4,27, prof. 2,1", modello: "Ø68,14 / Ø76,68 · 2,1" },
      { nome: "choke", disegno: "Ø55,63 / Ø64,92 prof. 14,5", modello: "Ø55,63 / Ø64,92 prof. 5,85" },
    ],
    dubbi: ["Ø int gola ricavato: 76,68 − 2 × 4,27 = 68,14", "fori filettati #10-32 disegnati con Ø nominale 4,83 (0,190 in)", "choke nel codolo Ø69,9 alto 14,5: nel modello fermata a 5,85"],
  },

  /* ------------------------------------------------------------ WR-284 / R32 */
  ...(["UDR-32", "PDR-32", "CPR-284-F", "CPR-284-G"] as const).map((id, i): DisegnoFlangia => ({
    id, sigla: ["IEC-UDR 32", "IEC-PDR 32", "CPR 284 F", "CPR 284 G"][i], forma: "rettangolare", lungoA: 114.3, lungoB: 76.2, raggioAngoli: 0, spessore: i < 2 ? 10 : 8,
    fori: [{ n: 4, d: i < 2 ? 6.35 : 6.53, ia: 97.22, ib: 29.36 }, { n: 6, d: i < 2 ? 6.35 : 6.53, ia: 65.08, ib: 59.14 }],
    gola: i === 1 ? golaAsse(84.2, 46.1, 4.78, 3.9, 3.9) : undefined,
    fonte: { file: `${FX}/R32/${["10L[1].pdf", "10H[1].pdf", "10D[1].pdf", "10C[1].pdf"][i]}`, pagina: 1, codice: ["10L", "10H", "10D", "10C"][i], anteprima: img(["10L", "10H", "10D", "10C"][i]) },
    confronto: i === 1 ? [{ file: "FLANGE TUTTE/Flange Flex per gommati/R32/PDR32.pdf", esito: "coincide con 10H" }] : undefined,
    quote: [
      { nome: "ingombro", disegno: "114,3 × 76,2", modello: "114,3 × 76,2" },
      { nome: "fori", disegno: `10 × Ø${i < 2 ? "6,35" : "6,53"} · 97,22×29,36 (4) / 65,08×59,14 (6)`, modello: "uguale" },
      { nome: "spessore", disegno: i < 2 ? "10,0" : "8,0", modello: i < 2 ? 10 : 8 },
      ...(i === 1 ? [{ nome: "gola", disegno: "asse 84,20 × 46,1 R3,9 · 4,78 CONST. · prof. 3,9", modello: "79,42×41,32 / 88,98×50,88 · 3,9" }] : []),
      ...(i === 3 ? [{ nome: "gola", disegno: "88,91 × 50,81 R2,4 · 2,4 CONST. · prof. 1,3", modello: "NON modellata" }] : []),
    ],
    dubbi: ["raggio angoli non quotato: vivi", ...(i === 1 ? ["gola PDR 32: tabella guarnizioni Tecnolambro asse 84,07 × 45,97 sezione 4,72 → coincide con Flexiguide (84,20 × 46,1, 4,78)"] : []), ...(i === 3 ? ["CPR 284 G: 88,91 × 50,81 R2,4 e «2.4 CONST.»: non si capisce se è asse o bordo, gola non modellata"] : [])],
  })),
];

const PER_ID: ReadonlyMap<string, DisegnoFlangia> = new Map(DISEGNI.map((d) => [d.id, d]));
export function disegnoDi(id: string | undefined): DisegnoFlangia | undefined {
  return id ? PER_ID.get(id) : undefined;
}

/** Posizioni dei fori (X lungo a, Y lungo b). */
export function foriDi(d: DisegnoFlangia): { x: number; y: number; d: number }[] {
  const out: { x: number; y: number; d: number }[] = [];
  for (const g of d.fori) {
    if (g.cerchio) {
      for (let i = 0; i < g.n; i++) {
        const a = ((i + 0.5) / g.n) * Math.PI * 2;
        out.push({ x: (Math.cos(a) * g.cerchio) / 2, y: (Math.sin(a) * g.cerchio) / 2, d: g.d });
      }
      continue;
    }
    const xs = g.n === 6 ? [-1, 0, 1] : [-1, 1];
    for (const sx of xs) for (const sy of [-1, 1]) out.push({ x: (sx * (g.ia ?? 0)) / 2, y: (sy * (g.ib ?? 0)) / 2, d: g.d });
  }
  return out;
}
