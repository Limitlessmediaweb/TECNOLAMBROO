import type { Prodotto } from "./types";
import { FLANGE, flangiaUsabile } from "./flange";
import { WR } from "./wr";

/**
 * Prodotti del configuratore e delle schede (parte A, 02/12/2026). Una riga per prodotto; `famiglia`
 * è la chiave della famiglia del sito (src/data/families.ts).
 *
 * Fonti:
 *  - guida rigida (tratto dritto, curve E/H, twist) e flessibili: apex-pes.com, configuratore guide d'onda
 *    (forme, misure, parametri e limiti) e schede delle flessibili (misure con dati pubblicati);
 *  - disassati, transizioni, terminazioni, pressurizzatori e spessori: Apex NON li pubblica ("su richiesta").
 *    Restano accesi con i dati del catalogo ufficiale Tecnolambro già nel sito (src/data/catalogo-ufficiale.json
 *    e i datasheet TTG / TR / TGP / TSP in src/data/catalogo-ditta.ts), segnati daVerificare.
 *
 * Valori di `parametri`: sono le scelte di partenza del configuratore (le più comuni), non dati di catalogo.
 * Chiavi speciali: `bocche: 1` = pezzo con una sola flangia; `verso` = twist destrorso/sinistrorso;
 * `wr2` = misura del lato B (transizioni).
 *
 * Flange: Apex le propone tutte per la misura scelta (lato A e B liberi, regola confermata anche dal
 * titolare il 29/11/2026). Il configuratore mostra comunque solo quelle della misura del lato.
 */

/** Famiglie: id = chiave della famiglia del sito. Nomi in italiano; le traduzioni sono in messages → cfg.famiglie. */
export const FAMIGLIE: readonly { id: string; nome: string }[] = [
  { id: "straight", nome: "Guida rigida dritta" },
  { id: "bends", nome: "Curve" },
  { id: "twists", nome: "Twist" },
  { id: "offsets", nome: "Disassati" },
  { id: "twistable", nome: "Guida flessibile twistabile" },
  { id: "seamless", nome: "Guida flessibile seamless" },
  { id: "transitions", nome: "Transizioni" },
  { id: "terminations", nome: "Terminazioni" },
  { id: "pressurizers", nome: "Pressurizzatori" },
  { id: "spacers", nome: "Spessori" },
];

/** Limiti e valori possibili di un parametro. */
export type RegolaParametro =
  | { tipo: "numero"; min: number; max: number; passo?: number; unita?: "mm" | "°" }
  | { tipo: "scelta"; valori: readonly (number | string)[]; unita?: "mm" | "°" };

const APEX_CONF = "apex-pes.com, configuratore guide d'onda (wg-config.js), letto il 01/12/2026";
const APEX_FLEX = "apex-pes.com, schede delle guide flessibili (wg-sheet.js), letto il 01/12/2026";
const CAT_TL = "catalogo ufficiale Tecnolambro nel sito (src/data/catalogo-ufficiale.json, righe confermate)";
const TIT_0712 = "decisione del titolare, visita in ditta del 07/12/2026 (CORREZIONI-07-12.md)";

const TUTTE_WR = WR.map((w) => w.id);
/** Misure con i dati pubblicati da Apex per la flessibile twistabile e la seamless. */
const WR_TWISTABILE = ["WR-22", "WR-28", "WR-34", "WR-42", "WR-51", "WR-62", "WR-75", "WR-90", "WR-112", "WR-137", "WR-159", "WR-187", "WR-229", "WR-284"];
// 19/12/2026: + WR-187 e WR-284, che hanno datasheet Tecnolambro (TLFX-48, TLFX-32 e TGFG-32, cartella DATASHEET FLEX)
const WR_SEAMLESS = ["WR-28", "WR-42", "WR-62", "WR-75", "WR-90", "WR-112", "WR-137", "WR-187", "WR-284"];

/** Tutte le flange con le quote complete per le misure del prodotto. */
const flangeDi = (misure: readonly string[]): string[] => FLANGE.filter((f) => flangiaUsabile(f) && f.perWR.some((w) => misure.includes(w))).map((f) => f.id);

const p = (x: Omit<Prodotto, "flangeCompatibili">, extraWR: string[] = []): Prodotto => ({ ...x, flangeCompatibili: flangeDi([...x.misureWR, ...extraWR]) });

export const PRODOTTI: readonly Prodotto[] = [
  /* ------------------------------------------------ guida rigida (Apex) */
  p({ id: "dritto", famiglia: "straight", nome: "Tratto dritto in guida rigida", misureWR: TUTTE_WR, parametri: { lunghezza: 300 }, fonte: APEX_CONF, daVerificare: ["misure da WR-340 a WR-2300: Apex le offre, da confermare che Tecnolambro le produca"] }),
  p({ id: "curva-e", famiglia: "bends", nome: "Curva piano E", misureWR: TUTTE_WR, parametri: { angolo: 90, gamba1: 100, gamba2: 100 }, fonte: APEX_CONF, daVerificare: ["raggio di curvatura standard: non pubblicato (si conferma in offerta)", "gambe di partenza 100 mm: scelta del sito, non dato Apex"] }),
  p({ id: "curva-h", famiglia: "bends", nome: "Curva piano H", misureWR: TUTTE_WR, parametri: { angolo: 90, gamba1: 100, gamba2: 100 }, fonte: APEX_CONF, daVerificare: ["raggio di curvatura standard: non pubblicato (si conferma in offerta)", "gambe di partenza 100 mm: scelta del sito, non dato Apex"] }),
  p({ id: "twist", famiglia: "twists", nome: "Twist in guida rigida", misureWR: TUTTE_WR, parametri: { angolo: 90, lunghezza: 100, verso: "destrorso" }, fonte: APEX_CONF, daVerificare: ["Apex non indica il verso: destrorso/sinistrorso è la nomenclatura Tecnolambro"] }),
  /* ------------------------------------------------ flessibili (Apex) */
  p({ id: "twistabile", famiglia: "twistable", nome: "Guida flessibile twistabile", misureWR: WR_TWISTABILE, parametri: { lunghezza: 600 }, fonte: `${APEX_CONF}; ${APEX_FLEX}` }),
  p({ id: "seamless", famiglia: "seamless", nome: "Guida flessibile seamless", misureWR: WR_SEAMLESS, parametri: { lunghezza: 600 }, fonte: `${APEX_CONF}; ${APEX_FLEX}`, daVerificare: ["Apex pubblica i dati di 7 misure; WR-187 e WR-284 dai datasheet Tecnolambro; il catalogo ufficiale ne ha 12 (WR-22, WR-51, WR-229 senza datasheet)"] }),
  /* ------------------------------------- famiglie non pubblicate da Apex (catalogo Tecnolambro) */
  p({ id: "disassato", famiglia: "offsets", nome: "Disassato in guida rigida", misureWR: WR_TWISTABILE, parametri: { spostamento: 20, lunghezza: 150 }, fonte: "configuratore Tecnolambro già nel sito (src/data/configurator/defaults.ts)", daVerificare: ["Apex non pubblica disassati", "tutte le misure del catalogo sono «da confermare»", "limiti di spostamento e lunghezza del vecchio configuratore"] }),
  p({ id: "transizione-137-112", famiglia: "transitions", nome: "Transizione WR-137 → WR-112", misureWR: ["WR-137"], parametri: { wr2: "WR-112", lunghezza: 100 }, fonte: `${CAT_TL}; datasheet TTG-70-84`, daVerificare: ["Apex non pubblica transizioni"] }, ["WR-112"]),
  p({ id: "transizione-112-90", famiglia: "transitions", nome: "Transizione WR-112 → WR-90", misureWR: ["WR-112"], parametri: { wr2: "WR-90", lunghezza: 100 }, fonte: `${CAT_TL}; datasheet TTG-84-100`, daVerificare: ["Apex non pubblica transizioni"] }, ["WR-90"]),
  p({ id: "transizione-90-75", famiglia: "transitions", nome: "Transizione WR-90 → WR-75", misureWR: ["WR-90"], parametri: { wr2: "WR-75", lunghezza: 100 }, fonte: `${CAT_TL}; datasheet TTG-100-120`, daVerificare: ["Apex non pubblica transizioni"] }, ["WR-75"]),
  // 07/12/2026: le altre coppie decise dal titolare (src/data/transizioni.ts)
  p({ id: "transizione-75-62", famiglia: "transitions", nome: "Transizione WR-75 → WR-62", misureWR: ["WR-75"], parametri: { wr2: "WR-62", lunghezza: 100 }, fonte: TIT_0712 }, ["WR-62"]),
  p({ id: "transizione-62-51", famiglia: "transitions", nome: "Transizione WR-62 → WR-51", misureWR: ["WR-62"], parametri: { wr2: "WR-51", lunghezza: 100 }, fonte: TIT_0712 }, ["WR-51"]),
  p({ id: "transizione-51-42", famiglia: "transitions", nome: "Transizione WR-51 → WR-42", misureWR: ["WR-51"], parametri: { wr2: "WR-42", lunghezza: 100 }, fonte: TIT_0712 }, ["WR-42"]),
  p({ id: "transizione-42-28", famiglia: "transitions", nome: "Transizione WR-42 → WR-28", misureWR: ["WR-42"], parametri: { wr2: "WR-28", lunghezza: 100 }, fonte: TIT_0712 }, ["WR-28"]),
  p({ id: "terminazione", famiglia: "terminations", nome: "Terminazione (carico)", misureWR: ["WR-42", "WR-62", "WR-112"], parametri: { bocche: 1 }, fonte: `${CAT_TL}; datasheet TR-220, TR-140, TR-84`, daVerificare: ["Apex non pubblica terminazioni", "lunghezza secondo il datasheet della misura (74 / 60 / 70 mm)"] }),
  p({ id: "pressurizzatore", famiglia: "pressurizers", nome: "Tronchetto pressurizzatore", misureWR: ["WR-22", "WR-34", "WR-51"], parametri: { lunghezza: 100 }, fonte: `${CAT_TL}; datasheet TGP-400, TGP-260, TGP-180`, daVerificare: ["Apex non pubblica pressurizzatori"] }),
  p({ id: "spessore", famiglia: "spacers", nome: "Spessore tra flange", misureWR: ["WR-42", "WR-90", "WR-112", "WR-187"], parametri: { spessore: 10 }, fonte: `${CAT_TL}; datasheet TSP-220, TSP-100, TLSPBR84, TSP-48`, daVerificare: ["Apex non pubblica spessori", "limiti 1–50 mm del vecchio configuratore"] }),
];

const ANGOLI = [90, 60, 45, 30] as const;
const LUNGHEZZA_APEX: RegolaParametro = { tipo: "numero", min: 1, max: 20000, unita: "mm" };

/**
 * Parametri che il cliente può cambiare, per prodotto. Quelli che non sono qui restano fissi
 * (es. lunghezza delle transizioni e dei pressurizzatori, dal datasheet).
 * Apex: lunghezze e gambe > 0 e fino a 20 000 mm, angoli 90/60/45/30° (altri valori: nelle note).
 */
export const REGOLE_PARAMETRI: Readonly<Record<string, Readonly<Record<string, RegolaParametro>>>> = {
  dritto: { lunghezza: LUNGHEZZA_APEX },
  "curva-e": { angolo: { tipo: "scelta", valori: ANGOLI, unita: "°" }, gamba1: LUNGHEZZA_APEX, gamba2: LUNGHEZZA_APEX },
  "curva-h": { angolo: { tipo: "scelta", valori: ANGOLI, unita: "°" }, gamba1: LUNGHEZZA_APEX, gamba2: LUNGHEZZA_APEX },
  twist: { angolo: { tipo: "scelta", valori: ANGOLI, unita: "°" }, lunghezza: LUNGHEZZA_APEX },
  twistabile: { lunghezza: LUNGHEZZA_APEX },
  seamless: { lunghezza: LUNGHEZZA_APEX },
  disassato: { spostamento: { tipo: "numero", min: 1, max: 300, unita: "mm" }, lunghezza: { tipo: "numero", min: 40, max: 2000, unita: "mm" } },
  "transizione-90-75": { lunghezza: { tipo: "scelta", valori: [100, 50], unita: "mm" } },
  spessore: { spessore: { tipo: "numero", min: 1, max: 50, unita: "mm" } },
};

/** Unità dei parametri fissi (per il riepilogo). */
export const UNITA_PARAMETRI: Readonly<Record<string, "mm" | "°">> = { lunghezza: "mm", gamba1: "mm", gamba2: "mm", spostamento: "mm", spessore: "mm", angolo: "°" };
