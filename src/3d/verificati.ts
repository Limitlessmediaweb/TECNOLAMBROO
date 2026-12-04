/**
 * Quali pezzi mostrano 3D e PDF sul sito (anteprima per papà, 02/12/2026).
 *
 * Regola: 3D, disegno e scheda PDF SOLO per le flange rifatte dalle quote dei nostri disegni
 * (src/3d/disegni-interni.ts) che NON hanno un dubbio aperto in DUBBI-3D.md.
 * Dubbio aperto = sezione A «Da decidere» (1–9), B12 (lato UDR 100 non stampato), B14 (choke CAR 48),
 * B15 (gola CPR 187 G / 284 G non modellata), C18 (CAR 70 «da confermare»).
 * NON bloccano: smussi e raggi non quotati (B10, B11) e profondità della choke nel codolo (B13), che
 * valgono per quasi tutte le flange e non cambiano le misure di accoppiamento.
 *
 * Tutti gli altri pezzi (le altre flange del catalogo, tutti i prodotti): niente 3D né PDF, il sito
 * mostra «Disegno disponibile su richiesta» e il bottone «Richiedi preventivo».
 */
import { DISEGNI } from "./disegni-interni";

/** id flangia → domanda aperta (breve, in italiano), con il numero del punto in DUBBI-3D.md */
export const DUBBI_APERTI: Readonly<Record<string, string>> = {
  "UDR-100": "fori Ø4,0 o Ø4,5; lato corto 40,50 non stampato (punti 3 e 12)",
  "PDR-100": "fori Ø4,0 o Ø4,5 (punto 3)",
  "UDR-84": "fori Ø4,0 o Ø4,5 (punto 3)",
  "PDR-84": "fori Ø4,0 o Ø4,5 (punto 3)",
  "UDR-70": "fori Ø5,0 o Ø5,5; ingombro (punti 4 e 5)",
  "PDR-70": "fori Ø5,0 o Ø5,5; ingombro (punti 4 e 5)",
  "CPR-112-F": "spessore 5,7 (F) e 6,4 (G) (punto 6)",
  "CPR-112-G": "spessore 5,7 (F) e 6,4 (G) (punto 6)",
  "CPR-137-F": "spessore 9,0 o 6,35; lato corto 49,2 o 49,30 (punti 1 e 2)",
  "CPR-137-G": "spessore 9,0 o 6,35; lato corto 49,2 o 49,30 (punti 1 e 2)",
  "M3922-59-006": "Ø esterno gola 39,39 o 39,47 (punto 7)",
  "M3922-59-007": "lato 47,63 o 47,75 (punto 8)",
  "PAR-70": "profondità gola 2,9 o 2,6 (punto 9)",
  "CAR-70": "quale coppia è gola e quale choke; profondità gola (punti 9 e 18)",
  "CAR-48": "choke con un solo diametro (punto 14)",
  "CPR-187-G": "gola non modellata: manca il disegno della gola (punto 15)",
  "CPR-284-G": "gola non modellata: manca il disegno della gola (punto 15)",
};

const RIFATTE = new Set(DISEGNI.map((d) => d.id));

/** Le flange con 3D e PDF pubblicati (rifatte dai nostri disegni, senza dubbi aperti). */
export const FLANGE_VERIFICATE: readonly string[] = DISEGNI.map((d) => d.id).filter((id) => !(id in DUBBI_APERTI));

const VERIFICATE = new Set(FLANGE_VERIFICATE);

/** true se la flangia ha 3D, disegno e scheda pubblicati. */
/**
 * Sigle (es. "IEC-UBR 100") delle flange verificate: le usa il configuratore, che ha i suoi id (UBR100).
 * Regola del titolare (05/12/2026): niente quote né 3D con misure non nostre (Apex, norme). Le altre
 * flange mostrano solo nome, sigla e compatibilità, con il 3D spento finché non c'è il nostro disegno.
 */
const SIGLE_VERIFICATE = new Set(DISEGNI.filter((d) => !(d.id in DUBBI_APERTI)).map((d) => d.sigla));
export const siglaVerificata = (sigla: string | undefined): boolean => Boolean(sigla && SIGLE_VERIFICATE.has(sigla));

export const flangiaVerificata = (id: string | undefined): boolean => Boolean(id && VERIFICATE.has(id));

/** true se la flangia è tra le 37 rifatte dai nostri disegni (anche con dubbi). */
export const flangiaRifatta = (id: string | undefined): boolean => Boolean(id && RIFATTE.has(id));
