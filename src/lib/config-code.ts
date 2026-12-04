import { SIZE_BY_WR, iecNumber } from "@/data/waveguides";
import { OTHER_FLANGE, flangeById } from "@/data/flanges";
import { finishInOf, isFlexible, type Finish, type PartSpec } from "@/data/configurator/types";
import { FLANGE_LETTER } from "@/data/catalogo-ditta";

/**
 * Codice di configurazione nello stile dei codici Tecnolambro: famiglia, numero IEC della guida,
 * geometria, flangia 1, flangia 2, finitura. Esempio: TFTG-100-600-UBR-PBR-ARG.
 *
 * Famiglie dai datasheet di catalogo: TFTG (flessibile twistabile), TCE / TCH (curva piano E / H),
 * TGF (flessibile seamless), TWR (twist rigido). [DA CONFERMARE con l'ufficio tecnico]: TDS per il
 * disassato (codice non trovato nei datasheet) e le sigle delle finiture diverse da ARG.
 *
 * 26/11/2026: tratto rigido TGR, transizione TTG, terminazione TR, pressurizzatore TGP, spessore TSP
 * (famiglie dei datasheet di catalogo). Nei datasheet della ditta il codice è compatto
 * (TGR-100/100-FG, lettere D E F G per le flange): qui resta il formato del configuratore, con le
 * sigle delle flange per esteso. AL = corpo in alluminio, STG = stagnatura [sigle provvisorie].
 */
const FAMILY: Record<string, string> = { twistable: "TFTG", seamless: "TGF", twist: "TWR", offset: "TDS", straight: "TGR", termination: "TR", pressure: "TGP", spacer: "TSP", transition: "TTG" };
const FINISH_CODE: Record<Finish, string> = { bright: "BRL", silver: "ARG", painted: "VRN", surtec: "S650", raw: "GRZ", tin: "STG", other: "ALT" };
/** coda delle finiture: esterna, e l'interna con «I» davanti solo se diversa (es. VRN-IARG) */
const finTail = (spec: PartSpec): string[] => {
  const inside = finishInOf(spec);
  return [FINISH_CODE[spec.finish] ?? "", inside !== spec.finish ? `I${FINISH_CODE[inside]}` : ""];
};
/** Sigle di finitura riconosciute in coda al codice (per toglierle dal cartiglio). */
export const FINISH_SUFFIX = /-(AL-)?(BRL|ARG|VRN|S650|GRZ|STG|ALT)(-I(BRL|ARG|S650|GRZ|STG|ALT))?(-G)?$/;

const n = (v: number | null | undefined) => String(Math.round((v ?? 0) * 10) / 10);

/** Sigla corta della flangia nel codice: UBR, PBR, CPRG, UG599… ("XX" per una flangia fuori elenco). */
export function flangeToken(id: string): string {
  if (id === OTHER_FLANGE) return "XX";
  const f = flangeById(id);
  if (!f) return id.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (f.family === "IEC") return f.id.replace(/\d+$/, "");
  if (f.family === "CPR") return `CPR${f.id.slice(-1)}`;
  return f.id.replace("-", "");
}

/**
 * Formato del codice articolo. UNICO punto da cambiare per passare al formato compatto della ditta:
 *  - "readable": TGR-100-100-UBR-PBR-BRL (sigle delle flange per esteso, finitura in coda) — oggi;
 *  - "compact":  TGR-100/100-FG (lettere D E F G delle flange, come nei datasheet della ditta).
 * 27/11/2026: scelto il compatto, come nei datasheet della ditta (es. TFTG-120/600-FF.GF).
 */
export const CODE_FORMAT: "readable" | "compact" = "compact";

/** Codice articolo del pezzo configurato: l'unica funzione che lo genera (3D, riepilogo, richiesta, PDF). */
export function configCode(spec: PartSpec): string {
  return CODE_FORMAT === "compact" ? compactCode(spec) : readableCode(spec);
}

/** Lettere dei codici della ditta: D UDR, E PDR, F UBR, G PBR (catalogo-ditta.ts). Le altre flange restano per esteso. */
const LETTER: Record<string, string> = Object.fromEntries(Object.entries(FLANGE_LETTER).map(([k, v]) => [v, k]));

/**
 * Formato compatto della ditta: FAMIGLIA-<n. IEC>/<L>-<lettere>, es. TGR-100/100-FG, TTG-84-100/100-EG,
 * TR-220/74-F. Flange senza lettera: sigla per esteso separata da un punto (TTG-84-100/100-F.CBR100).
 * Finitura e materiale non compaiono (nei datasheet non ci sono). [DA CONFERMARE: H e I delle CPR]
 */
export function compactCode(spec: PartSpec): string {
  const parts = readableParts(spec);
  const letters = parts.flanges.map((t) => LETTER[t] ?? t);
  // Flessibili twistabili: ogni flangia è "<lettera>F", separate da un punto, come nei datasheet TFTG
  // (FF.GF = UBR + PBR, GF.GF = PBR + PBR, DF.EF = UDR + PDR). [DA CONFERMARE: cosa indica la seconda F]
  if (spec.type === "twistable") {
    return `${parts.family}-${parts.sizes.join("-")}/${parts.geometry}-${letters.map((l) => (l.length === 1 ? `${l}F` : l)).join(".")}`;
  }
  const tail =letters.every((l) => l.length === 1) ? letters.join("") : letters.join(".");
  return `${parts.family}-${parts.sizes.join("-")}/${parts.geometry}-${tail}`;
}

type CodeParts = { family: string; sizes: string[]; geometry: string; flanges: string[]; tail: string[] };

function readableCode(spec: PartSpec): string {
  const p = readableParts(spec);
  return [p.family, ...p.sizes, p.geometry, ...p.flanges, ...p.tail].join("-");
}

function readableParts(spec: PartSpec): CodeParts {
  const size = SIZE_BY_WR.get(spec.wr);
  const iec = size ? iecNumber(size) : spec.wr.replace("WR-", "WR");
  const flanges = [flangeToken(spec.f1), flangeToken(spec.f2)];
  let family: string;
  let geometry: string;
  if (spec.type === "bend") {
    family = spec.plane === "H" ? "TCH" : "TCE";
    const legs = spec.leg1 === spec.leg2 ? n(spec.leg1) : `${n(spec.leg1)}X${n(spec.leg2)}`;
    geometry = (spec.angle ?? 90) === 90 ? legs : `${legs}-A${n(spec.angle)}`;
  } else if (spec.type === "twist") {
    family = FAMILY.twist;
    geometry = `${n(spec.length)}${(spec.rotation ?? 90) === 90 ? "" : `-R${n(spec.rotation)}`}${spec.direction === "ccw" ? "-LH" : ""}`;
  } else if (spec.type === "offset") {
    family = `${FAMILY.offset}${spec.plane === "H" ? "H" : "E"}`;
    geometry = `${n(spec.length)}X${n(spec.offset)}`;
  } else if (spec.type === "transition") {
    const s2 = spec.wr2 ? SIZE_BY_WR.get(spec.wr2) : undefined;
    family = FAMILY.transition;
    // come nei datasheet TTG: prima la misura con il numero IEC più basso, flange nello stesso ordine
    const n2 = s2 ? iecNumber(s2) : "XX";
    const swap = Number(n2) < Number(iec);
    const sizes = swap ? [n2, iec] : [iec, n2];
    const tail = [spec.material === "al" ? "AL" : "", ...finTail(spec)].filter(Boolean);
    return { family, sizes, geometry: n(spec.length), flanges: swap ? [...flanges].reverse() : flanges, tail };
  } else if (spec.type === "termination") {
    const tail = [spec.material === "al" ? "AL" : "", ...finTail(spec)].filter(Boolean);
    return { family: FAMILY.termination, sizes: [iec], geometry: n(spec.length), flanges: [flanges[0]], tail };
  } else {
    family = FAMILY[spec.type] ?? "TL";
    geometry = n(spec.length);
  }
  const tail = [spec.material === "al" ? "AL" : "", ...finTail(spec), isFlexible(spec.type) && spec.jacket ? "G" : ""].filter(Boolean);
  return { family, sizes: [iec], geometry, flanges, tail };
}
