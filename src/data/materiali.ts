import { finishInOf, type Finish, type Material, type PartSpec, type PartType } from "./configurator/types";

/**
 * MATERIALE DEL CORPO e trattamenti che dipendono dal materiale (decisione del titolare, visita in ditta
 * del 07/12/2026). Unica fonte per configuratore, schede prodotto e datasheet.
 *
 *  - Materiali: «Copper Alloy» (scritto così, in tutte le lingue) e Alluminio.
 *  - Si sceglie prima il materiale, poi i trattamenti.
 *  - Con l'Alluminio NON c'è la brillantatura. Surtec 650 resta il trattamento dell'alluminio
 *    (com'era già: «Surtec 650 è per pezzi in alluminio»).
 *  - Flessibili seamless e twistabile: solo Copper Alloy (il passo del materiale si salta).
 *  - Flessibile twistabile: trattamento solo argentatura (dentro e fuori), niente verniciatura.
 *  - Tratto dritto: trattamento interno come gli altri pezzi, esterno = Verniciatura.
 *  - La verniciatura non va mai all'interno.
 *  - Guaina (19/12/2026): sulla twistabile TFTG è SEMPRE montata e inclusa (tutti i datasheet TFTG della ditta,
 *    ogni misura e lunghezza: «External Jacket: gomma siliconica MIL-S-23586»). Sulla seamless resta a scelta
 *    (i datasheet TGRF/TGF/TLFX hanno anche versioni senza guaina: Entek, verniciate o nude).
 */

export const MATERIALI: readonly Material[] = ["cu", "al"];

/** Nome del materiale in italiano e in inglese (datasheet). «Copper Alloy» non si traduce. */
export const NOME_MATERIALE: Record<Material, { it: string; en: string }> = {
  cu: { it: "Copper Alloy", en: "Copper Alloy" },
  al: { it: "Alluminio", en: "Aluminium" },
};

/** Materiali possibili per il tipo di pezzo. */
export function materialiPer(type: PartType): readonly Material[] {
  return type === "twistable" || type === "seamless" ? ["cu"] : MATERIALI;
}

/** Materiali per famiglia del sito (schede prodotto: chiavi di src/data/families.ts). */
export function materialiPerFamiglia(famiglia: string): readonly Material[] {
  return famiglia === "twistable" || famiglia === "seamless" ? ["cu"] : MATERIALI;
}

/** Il materiale si sceglie (più di una possibilità) o è fisso? */
export const materialeFisso = (type: PartType): boolean => materialiPer(type).length < 2;

/** Materiale effettivo della configurazione (assente = Copper Alloy). */
export const materialeDi = (s: { type: PartType; material?: Material }): Material => (materialiPer(s.type).includes(s.material ?? "cu") ? (s.material ?? "cu") : materialiPer(s.type)[0]);

/** La guaina è fissa e inclusa (niente scelta con/senza)? Solo sulla twistabile. */
export const guainaFissa = (type: PartType): boolean => type === "twistable";

/** Tutti i trattamenti del configuratore, nell'ordine (decisione del titolare del 04/12/2026). */
const TUTTI: readonly Finish[] = ["bright", "silver", "painted", "tin", "surtec", "raw", "other"];

/** Trattamenti per materiale: niente brillantatura sull'alluminio, Surtec 650 solo sull'alluminio. */
export const TRATTAMENTI_MATERIALE: Readonly<Record<Material, readonly Finish[]>> = {
  cu: TUTTI.filter((f) => f !== "surtec"),
  al: TUTTI.filter((f) => f !== "bright"),
};

/** Trattamenti che si possono scegliere per tipo, materiale e zona (in = interno, out = esterno). */
export function trattamentiPer(type: PartType, material: Material, zone: "in" | "out"): readonly Finish[] {
  if (type === "twistable") return ["silver"];
  if (type === "straight" && zone === "out") return ["painted"];
  const list = TRATTAMENTI_MATERIALE[material];
  return zone === "in" ? list.filter((f) => f !== "painted") : list;
}

/**
 * Riporta materiale e trattamenti della configurazione dentro le regole: materiale ammesso per il pezzo,
 * trattamenti ammessi per quel materiale. Le scelte valide restano; le altre passano alla prima ammessa.
 */
export function conTrattamenti(s: PartSpec): PartSpec {
  const material = materialeDi(s);
  const outs = trattamentiPer(s.type, material, "out");
  const ins = trattamentiPer(s.type, material, "in");
  const finish = outs.includes(s.finish) ? s.finish : outs[0];
  const prima = finishInOf(s);
  const finishIn = ins.includes(prima) ? prima : ins.includes(finish) ? finish : ins[0];
  return { ...s, material: material === "al" ? "al" : undefined, finish, finishIn, ...(guainaFissa(s.type) ? { jacket: 1 as const } : {}) };
}
