import type { PartType } from "./configurator/types";

/**
 * Famiglie spente dal sito (30/11/2026): transizione, terminazione e pressurizzatore.
 * Unico punto di controllo: da qui spariscono da card in home, /prodotti, configuratore (tipi, codici,
 * datasheet, 3D) e sitemap, perché tutto il sito legge i prodotti da src/data/catalogo.ts che le filtra.
 * Le vecchie URL (/prodotti#transizione, /configuratore?tipo=transizione, …) portano a /prodotti (next.config.ts).
 * Per riaccenderne una basta toglierla da questa lista. Il codice resta tutto.
 */
export const FAMIGLIE_SPENTE: readonly PartType[] = ["transition", "termination", "pressure"];

export const familyActive = (type: PartType): boolean => !FAMIGLIE_SPENTE.includes(type);

/** Valore di ?tipo= del configuratore e ancora in /prodotti delle famiglie spente (per i redirect). */
export const PARAM_SPENTI: Record<string, string> = { transition: "transizione", termination: "terminazione", pressure: "pressurizzatore" };
