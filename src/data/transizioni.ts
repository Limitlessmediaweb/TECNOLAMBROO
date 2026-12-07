/**
 * Transizioni di guida a catalogo (decisione del titolare, visita in ditta del 07/12/2026).
 * Sono le SOLE coppie di misure proposte dal sito: configuratore, schede prodotto e datasheet leggono da qui.
 * Materiali: Copper Alloy o Alluminio (src/data/materiali.ts).
 */
export const TRANSIZIONI: readonly (readonly [string, string])[] = [
  ["WR-137", "WR-112"],
  ["WR-112", "WR-90"],
  ["WR-90", "WR-75"],
  ["WR-75", "WR-62"],
  ["WR-62", "WR-51"],
  ["WR-51", "WR-42"],
  ["WR-42", "WR-28"],
];

/** Misure del lato 2 possibili partendo da `wr` (in tutte e due le direzioni). */
export function partnerTransizione(wr: string): string[] {
  return TRANSIZIONI.flatMap(([a, b]) => (a === wr ? [b] : b === wr ? [a] : []));
}

/** La coppia (in un verso o nell'altro) è a catalogo? */
export function transizioneAmmessa(wr: string, wr2: string | undefined): boolean {
  return Boolean(wr2) && TRANSIZIONI.some(([a, b]) => (a === wr && b === wr2) || (a === wr2 && b === wr));
}
