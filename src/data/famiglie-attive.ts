import type { PartType } from "./configurator/types";

/**
 * TUTTE LE FAMIGLIE ACCESE (02/12/2026): rigida dritta, curve, twist, disassati, flessibili twistabile e
 * seamless, transizioni, terminazioni, pressurizzatori, spessori. Unico punto di controllo.
 *
 * Per spegnerne una: metterla in FAMIGLIE_SPENTE (chiave famiglia del sito) e il suo tipo in TIPI_SPENTI.
 * Le famiglie spente spariscono da configuratore, schede, /prodotti e sitemap.
 */
export const FAMIGLIE_ATTIVE: readonly string[] = ["straight", "bends", "twists", "offsets", "twistable", "seamless", "transitions", "terminations", "pressurizers", "spacers"];
export const FAMIGLIE_SPENTE: readonly string[] = [];

/** La famiglia del sito (src/data/prodotti.ts → famiglia) è accesa? */
export const famigliaAttiva = (id: string): boolean => FAMIGLIE_ATTIVE.includes(id) && !FAMIGLIE_SPENTE.includes(id);

/** Tipi del vecchio catalogo (src/data/catalogo.ts) spenti: nessuno. */
export const TIPI_SPENTI: readonly PartType[] = [];
export const familyActive = (type: PartType): boolean => !TIPI_SPENTI.includes(type);

/** Prima del 02/12 servivano ai redirect delle famiglie spente: ora vuoto. */
export const PARAM_SPENTI: Record<string, string> = {};
