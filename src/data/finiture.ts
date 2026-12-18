import type { OpzioneFinitura } from "./types";
import type { Material } from "./configurator/types";

/**
 * Finiture delle SCHEDE PRODOTTO e del motore 3D delle schede (src/3d). Stesse regole del configuratore
 * (src/data/materiali.ts), così schede, configuratore e datasheet dicono la stessa cosa.
 *
 * Decisioni del titolare:
 *  - 04/12/2026: trattamenti brillantatura, argentatura, stagnatura, Surtec 650, grezzo (e «altro» nelle note);
 *  - 07/12/2026: si sceglie prima il materiale (Copper Alloy o Alluminio), poi i trattamenti. Con
 *    l'alluminio niente brillantatura; Surtec 650 solo sull'alluminio. Flessibili solo Copper Alloy; la
 *    twistabile solo argentata. Tratto dritto: esterno = verniciatura.
 *  - Verniciatura: una sola voce, «Verniciatura», colore su richiesta. Si vernicia l'esterno del corpo e
 *    TUTTO il contorno delle flange; resta senza vernice solo la faccia frontale di accoppiamento. Mai all'interno.
 *  - Rivestimento: gomma siliconica nera (MIL-S-23586), solo sulle flessibili.
 *  - 19/12/2026: sulla twistabile la guaina è sempre montata e inclusa (tutti i datasheet TFTG): niente
 *    «nessun rivestimento» per la twistabile (src/data/materiali.ts → guainaFissa).
 */
export interface FinituraDati extends OpzioneFinitura {
  /** famiglie su cui si può scegliere; assente = tutte */
  famiglie?: readonly string[];
  /** materiali su cui si fa; assente = tutti */
  materiali?: readonly Material[];
}

const FONTE = "decisioni del titolare del 04/12/2026 e del 07/12/2026 (trattamenti per materiale)";
const RIGIDE = ["straight", "bends", "twists", "offsets", "transitions", "terminations", "pressurizers", "spacers"] as const;
/** rigide senza il tratto dritto (che fuori ha solo la verniciatura) */
const RIGIDE_NO_DRITTO = RIGIDE.filter((f) => f !== "straight");
const FLESSIBILI = ["twistable", "seamless"] as const;

const trattamenti = (zona: "interno" | "esterno"): FinituraDati[] => {
  const tutte = zona === "interno" ? [...RIGIDE, "seamless"] : [...RIGIDE_NO_DRITTO, "seamless"];
  return [
    { id: `${zona}-brillantatura`, nome: "Brillantatura", zona, tipo: "trattamento", fonte: FONTE, famiglie: tutte, materiali: ["cu"] },
    { id: `${zona}-argentatura`, nome: "Argentatura", zona, tipo: "trattamento", fonte: FONTE, famiglie: [...tutte, "twistable"] },
    { id: `${zona}-stagnatura`, nome: "Stagnatura", zona, tipo: "trattamento", fonte: FONTE, famiglie: tutte },
    { id: `${zona}-surtec650`, nome: "Surtec 650", zona, tipo: "trattamento", fonte: FONTE, famiglie: tutte, materiali: ["al"] },
    { id: `${zona}-nessun-trattamento`, nome: "Nessun trattamento", zona, tipo: "trattamento", fonte: FONTE, famiglie: tutte },
  ];
};

export const FINITURE: readonly FinituraDati[] = [
  ...trattamenti("interno"),
  ...trattamenti("esterno"),
  // il tratto dritto fuori è sempre verniciato: niente «nessuna verniciatura»
  { id: "verniciatura-nessuna", nome: "Nessuna verniciatura", zona: "esterno", tipo: "verniciatura", fonte: FONTE, famiglie: [...RIGIDE_NO_DRITTO, ...FLESSIBILI] },
  // colore indicativo del 3D: il colore vero è su richiesta
  { id: "verniciatura", nome: "Verniciatura", zona: "esterno", tipo: "verniciatura", colore: "#2b3442", fonte: FONTE, famiglie: [...RIGIDE, "seamless"] },
  { id: "rivestimento-nessuno", nome: "Nessun rivestimento", zona: "esterno", tipo: "rivestimento", fonte: FONTE, famiglie: [...RIGIDE, "seamless"] },
  { id: "rivestimento-silicone", nome: "Gomma siliconica nera (MIL-S-23586)", zona: "esterno", tipo: "rivestimento", colore: "#202124", fonte: FONTE, famiglie: FLESSIBILI },
];

/** La finitura si può scegliere per questa famiglia? */
export const finituraPerFamiglia = (f: FinituraDati, famiglia: string): boolean => !f.famiglie || f.famiglie.includes(famiglia);

/** Scelte di partenza: argentatura dentro e fuori, niente verniciatura, niente rivestimento. */
export const FINITURE_DEFAULT = {
  interne: ["interno-argentatura"],
  esterne: ["esterno-argentatura", "verniciatura-nessuna", "rivestimento-nessuno"],
} as const;
