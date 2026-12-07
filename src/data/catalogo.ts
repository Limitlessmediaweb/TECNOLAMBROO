/**
 * Catalogo ufficiale per il configuratore: prodotti, misure e flange vengono SOLO da qui.
 * Il dato è src/data/catalogo-ufficiale.json, generato da CATALOGO-UFFICIALE.csv con
 * `npm run catalogo:ufficiale` (scripts/catalogo-ufficiale.mjs): non si scrive a mano.
 *
 * Le righe "da confermare" (status "tbc") non esistono nel sito: si vedono, con il badge DA CONFERMARE,
 * solo con NEXT_PUBLIC_CATALOGO_DA_CONFERMARE = "1" (controllo interno). Le domande aperte sono in
 * catalogo/ufficiale/DOMANDE-PAPA.md.
 *
 * Le quote delle flange restano in src/data/flanges.ts (norma Spinner): una flangia del catalogo
 * senza quote lì non si può disegnare e non entra nel configuratore.
 */
import data from "./catalogo-ufficiale.json";
import { FLANGES, type FlangeDef } from "./flanges";
import { WR_LIST } from "./waveguides";
import type { PartType, Plane } from "./configurator/types";
import { familyActive } from "./famiglie-attive";
import { TRANSIZIONI } from "./transizioni";

export type CatStatus = "ok" | "tbc";

export type RawProduct = {
  type: PartType;
  plane?: Plane;
  wr: string;
  wr2?: string;
  code?: string;
  status: CatStatus;
  data?: string;
  flanges: string[];
  flanges2?: string[];
  rec: string[];
  rec2?: string[];
  generic?: boolean;
};

function showTbc(): boolean {
  // Versione finale: le righe «da confermare» non si vedono da nessuna parte, nemmeno in anteprima,
  // salvo con NEXT_PUBLIC_CATALOGO_DA_CONFERMARE="1" esplicito (es. per un controllo con il titolare).
  // 04/12/2026: tutte le famiglie e tutte le misure del catalogo sono visibili (ogni ordine è una richiesta
  // di preventivo, la fattibilità si valuta lì). Nessun badge «da confermare» sul sito.
  return true;
}
/** In questa build si vedono anche le righe da confermare (anteprima). */
export const SHOW_TBC = showTbc();

/**
 * Transizioni: SOLO le coppie decise dal titolare il 07/12/2026 (src/data/transizioni.ts). Se il CSV ha la
 * riga si tengono le sue flange consigliate; le coppie che il CSV non ha entrano con tutte le flange della misura.
 */
function transizioni(rows: RawProduct[]): RawProduct[] {
  return TRANSIZIONI.map(([wr, wr2]) => {
    const row = rows.find((p) => p.type === "transition" && ((p.wr === wr && p.wr2 === wr2) || (p.wr === wr2 && p.wr2 === wr)));
    if (!row) return { type: "transition", wr, wr2, status: "ok", flanges: ["*"], flanges2: ["*"], rec: [], rec2: [], generic: true } satisfies RawProduct;
    const flip = row.wr !== wr;
    return { ...row, wr, wr2, status: "ok", rec: flip ? (row.rec2 ?? row.rec) : row.rec, rec2: flip ? row.rec : (row.rec2 ?? row.rec) };
  });
}

// le famiglie spente (src/data/famiglie-attive.ts) non esistono per il sito
const RAW = data.products as RawProduct[];
const ALL = [...RAW.filter((p) => p.type !== "transition"), ...transizioni(RAW)].filter((p) => familyActive(p.type));
const PRODUCTS = ALL.filter((p) => SHOW_TBC || p.status === "ok");
const FLANGE_STATUS = data.flanges as Record<string, CatStatus>;

/** Una flangia proposta per un lato del pezzo. */
export type CatFlange = { def: FlangeDef; status: CatStatus; rec: boolean };

const samePlane = (p: RawProduct, plane: Plane | undefined) => p.type !== "bend" || p.plane === (plane ?? "E");

/**
 * Il prodotto a catalogo per tipo, misura (e piano per le curve, lato 2 per le transizioni).
 * Transizione senza `wr2`: la prima coppia che contiene la misura.
 */
export function catalogProduct(type: PartType, wr: string, plane?: Plane, wr2?: string): RawProduct | undefined {
  if (type === "transition") return PRODUCTS.find((p) => p.type === type && (wr2 ? (p.wr === wr && p.wr2 === wr2) || (p.wr === wr2 && p.wr2 === wr) : p.wr === wr || p.wr2 === wr));
  return PRODUCTS.find((p) => p.type === type && p.wr === wr && samePlane(p, plane));
}

/** Misure a catalogo per il tipo, nell'ordine del sito. */
export function catalogSizes(type: PartType, plane?: Plane): string[] {
  return WR_LIST.filter((wr) => catalogProduct(type, wr, plane));
}

/** Il tipo ha almeno un prodotto visibile in questa build? */
export function typeInCatalog(type: PartType, plane?: Plane): boolean {
  return catalogSizes(type, plane).length > 0;
}

/** Misura iniziale: WR-90 se c'è, altrimenti la prima a catalogo (preferendo le confermate). */
export function firstSize(type: PartType, plane?: Plane, prefer = "WR-90"): string {
  const sizes = catalogSizes(type, plane);
  if (sizes.includes(prefer)) return prefer;
  return sizes.find((wr) => catalogProduct(type, wr, plane)?.status === "ok") ?? sizes[0] ?? prefer;
}

/** Misure del lato 2 di una transizione partendo da `wr`: prima le coppie confermate. */
export function transitionPartners(wr: string): string[] {
  const out = PRODUCTS.filter((p) => p.type === "transition" && (p.wr === wr || p.wr2 === wr)).map((p) => ({ wr: p.wr === wr ? p.wr2! : p.wr, ok: p.status === "ok" }));
  return [...out.filter((x) => x.ok), ...out.filter((x) => !x.ok)].map((x) => x.wr);
}

type Side = { type: PartType; wr: string; plane?: Plane; wr2?: string };

/** Misura della guida sul lato `side` (sulle transizioni il lato 2 è la seconda misura). */
export function sideSize(s: Side, side: 1 | 2): string {
  return side === 2 && s.type === "transition" && s.wr2 ? s.wr2 : s.wr;
}

/**
 * Flange per un lato del pezzo: TUTTE le flange della misura con le quote in flanges.ts (norme IEC/EIA),
 * le consigliate dai nostri datasheet per prime. Regola del titolare (29/11/2026): flangia 1 e
 * flangia 2 si scelgono liberamente su ogni prodotto, anche diverse tra loro; nessuna combinazione
 * è bloccata e non si scrivono avvisi: la fattibilità si valuta nel preventivo.
 */
export function catalogFlanges(s: Side, side: 1 | 2): CatFlange[] {
  const p = catalogProduct(s.type, s.wr, s.plane, s.wr2);
  const wr = sideSize(s, side);
  let recs: string[] = [];
  if (p) {
    // sulle transizioni il prodotto può essere scritto al contrario (wr2 → wr)
    const flip = s.type === "transition" && p.wr !== s.wr;
    const lado2 = (side === 2) !== flip && s.type === "transition";
    recs = lado2 ? (p.rec2 ?? p.rec) : p.rec;
  }
  const out: CatFlange[] = (FLANGES[wr] ?? []).map((def) => ({ def, status: "ok" as CatStatus, rec: recs.includes(def.label) }));
  const order = (f: CatFlange) => (f.rec ? recs.indexOf(f.def.label) : 100);
  return out.sort((a, b) => order(a) - order(b));
}

/** La flangia `id` si può scegliere su quel lato? Sì, se è una flangia della misura (o "Altra flangia"). */
export function flangeAllowed(s: Side, side: 1 | 2, id: string, other = "other"): boolean {
  return id === other || (FLANGES[sideSize(s, side)] ?? []).some((f) => f.id === id);
}

/**
 * Flange di partenza consigliate dai nostri datasheet: la prima consigliata sul lato 1 e, sul lato 2,
 * la seconda consigliata (es. UBR + PBR) o la stessa se ce n'è una sola. Transizione: la prima
 * consigliata di ciascun lato.
 */
export function defaultFlanges(s: Side, other = "other"): [string, string] {
  const l1 = catalogFlanges(s, 1);
  const f1 = l1[0]?.def.id ?? other;
  if (s.type === "transition") return [f1, catalogFlanges(s, 2)[0]?.def.id ?? other];
  const recs = l1.filter((f) => f.rec);
  return [f1, s.type === "termination" ? f1 : (recs[1]?.def.id ?? f1)];
}

/** Righe confermate di un tipo (sempre senza le «da confermare», qualunque sia il flag). */
export function confirmedProducts(type: PartType): RawProduct[] {
  return ALL.filter((p) => p.type === type && p.status === "ok");
}

/** Numeri per i controlli e il report. */
export function catalogCounts() {
  const fl = Object.values(FLANGE_STATUS);
  return {
    productsOk: ALL.filter((p) => p.status === "ok").length,
    productsTbc: ALL.filter((p) => p.status === "tbc").length,
    flangesOk: fl.filter((x) => x === "ok").length,
    flangesTbc: fl.filter((x) => x === "tbc").length,
  };
}
