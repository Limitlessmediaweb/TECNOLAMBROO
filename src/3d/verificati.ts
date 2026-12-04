/**
 * Quali flange mostrano il 3D sul sito.
 *
 * Decisione del titolare (05/12/2026): OGNI flangia e ogni prodotto ha un 3D pulito e generico, senza
 * quote; anche i pezzi senza misure nei dati. Sul sito non si mostra nessuna quota e non si scarica
 * nessun disegno quotato: le misure precise le dà l'ufficio nel preventivo.
 * Dove i disegni Tecnolambro e quelli di altre fonti sono diversi valgono i nostri: la forma delle 37
 * flange in src/3d/disegni-interni.ts viene da lì (vedi src/3d/geometria/flangia.ts).
 *
 * Le domande ancora aperte sui disegni (DUBBI-3D.md) restano qui sotto come promemoria interno:
 * non spengono più niente sul sito.
 */
import { DISEGNI } from "./disegni-interni";

/** id flangia → domanda aperta sul nostro disegno (promemoria interno, punti di DUBBI-3D.md) */
export const DUBBI_APERTI: Readonly<Record<string, string>> = {
  "UDR-100": "punti 3 e 12",
  "PDR-100": "punto 3",
  "UDR-84": "punto 3",
  "PDR-84": "punto 3",
  "UDR-70": "punti 4 e 5",
  "PDR-70": "punti 4 e 5",
  "CPR-112-F": "punto 6",
  "CPR-112-G": "punto 6",
  "CPR-137-F": "punti 1 e 2",
  "CPR-137-G": "punti 1 e 2",
  "M3922-59-006": "punto 7",
  "M3922-59-007": "punto 8",
  "PAR-70": "punto 9",
  "CAR-70": "punti 9 e 18",
  "CAR-48": "punto 14",
  "CPR-187-G": "punto 15",
  "CPR-284-G": "punto 15",
};

const RIFATTE = new Set(DISEGNI.map((d) => d.id));

/** Le flange rifatte dai nostri disegni (hanno la pagina pronta alla build). */
export const FLANGE_RIFATTE: readonly string[] = DISEGNI.map((d) => d.id);

/** true se la flangia è tra le 37 rifatte dai nostri disegni. */
export const flangiaRifatta = (id: string | undefined): boolean => Boolean(id && RIFATTE.has(id));

/** Compatibilità con il codice che chiedeva «ha il 3D?»: ora la risposta è sempre sì. */
export const flangiaVerificata = (id: string | undefined): boolean => Boolean(id);
export const siglaVerificata = (sigla: string | undefined): boolean => Boolean(sigla);
/** Usata solo dai disegni interni (scripts/genera-pdf.mjs): le flange con un nostro disegno. */
export const FLANGE_VERIFICATE: readonly string[] = FLANGE_RIFATTE;
