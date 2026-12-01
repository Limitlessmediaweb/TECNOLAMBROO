import type { OpzioneFinitura } from "./types";

/**
 * Finiture, trattamenti, verniciatura e rivestimenti (parte A, 02/12/2026).
 *
 * Fonte: apex-pes.com, configuratore guide d'onda (wg-config.js) e pagina dei codici (part-numbering),
 * letti il 01/12/2026. Testi riscritti; nessun testo copiato.
 *  - Trattamenti del corpo: argentatura, nichelatura, stagnatura, passivazione SURTEC 650, nessun trattamento.
 *    Apex non distingue interno ed esterno: qui la stessa lista vale per le due zone (vedi DUBBI-A.md).
 *  - Flessibile twistabile: sempre argentata. Seamless: argentata o senza trattamento.
 *  - Verniciatura: Apex propone solo il nero (il grigio RAL 7035 e il bianco sono solo nella tabella dei
 *    codici, non nelle scelte: non proposti). Niente verniciatura sulla twistabile.
 *  - Rivestimento: gomma siliconica nera (MIL-S-23586), solo sulle flessibili.
 *
 * Regola del contratto comune: sulla flangia verniciatura e colore vanno SOLO all'esterno, MAI
 * all'interno, MAI sulla faccia frontale di accoppiamento.
 */
export interface FinituraDati extends OpzioneFinitura {
  /** famiglie su cui si può scegliere; assente = tutte */
  famiglie?: readonly string[];
}

const FONTE = "apex-pes.com, configuratore guide d'onda (wg-config.js) e pagina dei codici, letti il 01/12/2026";
const RIGIDE = ["straight", "bends", "twists", "offsets", "transitions", "terminations", "pressurizers", "spacers"] as const;
const FLESSIBILI = ["twistable", "seamless"] as const;

const trattamenti = (zona: "interno" | "esterno"): FinituraDati[] => [
  { id: `${zona}-argentatura`, nome: "Argentatura", zona, tipo: "trattamento", fonte: FONTE },
  { id: `${zona}-nichelatura`, nome: "Nichelatura", zona, tipo: "trattamento", fonte: FONTE, famiglie: RIGIDE },
  { id: `${zona}-stagnatura`, nome: "Stagnatura", zona, tipo: "trattamento", fonte: FONTE, famiglie: RIGIDE },
  { id: `${zona}-surtec650`, nome: "Passivazione SURTEC 650", zona, tipo: "trattamento", fonte: FONTE, famiglie: RIGIDE },
  { id: `${zona}-nessun-trattamento`, nome: "Nessun trattamento", zona, tipo: "trattamento", fonte: FONTE, famiglie: [...RIGIDE, "seamless"] },
];

export const FINITURE: readonly FinituraDati[] = [
  ...trattamenti("interno"),
  ...trattamenti("esterno"),
  { id: "verniciatura-nessuna", nome: "Nessuna verniciatura", zona: "esterno", tipo: "verniciatura", fonte: FONTE },
  { id: "verniciatura-nero", nome: "Verniciatura nera", zona: "esterno", tipo: "verniciatura", colore: "#16181b", fonte: FONTE, famiglie: [...RIGIDE, "seamless"] },
  { id: "rivestimento-nessuno", nome: "Nessun rivestimento", zona: "esterno", tipo: "rivestimento", fonte: FONTE },
  { id: "rivestimento-silicone", nome: "Gomma siliconica nera (MIL-S-23586)", zona: "esterno", tipo: "rivestimento", colore: "#202124", fonte: FONTE, famiglie: FLESSIBILI },
];

/** La finitura si può scegliere per questa famiglia? */
export const finituraPerFamiglia = (f: FinituraDati, famiglia: string): boolean => !f.famiglie || f.famiglie.includes(famiglia);

/** Scelte di partenza: argentatura dentro e fuori, niente verniciatura, niente rivestimento. */
export const FINITURE_DEFAULT = {
  interne: ["interno-argentatura"],
  esterne: ["esterno-argentatura", "verniciatura-nessuna", "rivestimento-nessuno"],
} as const;
