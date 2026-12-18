/**
 * Righe del datasheet del configuratore (29/11/2026), in italiano / inglese.
 *
 * Regola del titolare: nel datasheet compare SOLO ciò che ha un valore reale. Un dato che manca non
 * scrive nessun segnaposto: la riga semplicemente non c'è.
 *
 * Decisione del titolare (04/12/2026): NESSUNA quota del pezzo nel datasheet. Niente sezione a × b,
 * niente raggi, ingombri o tolleranze: le dà l'ufficio nel preventivo. Restano prodotto, sigle, banda,
 * flange (solo sigla), materiali, trattamenti e dati elettrici. Le uniche misure in mm sono i valori
 * RICHIESTI dal cliente nel configuratore (lunghezza, gambe, spostamento), scritti come «richiesti».
 *
 * Da dove arrivano i valori:
 *  - blocco «Configurazione»: dalle scelte fatte nel configuratore;
 *  - blocco «Dati tecnici»: dalla tabella normalizzata delle guide (data/waveguides.ts: banda e taglio
 *    TE10) e da UN solo file di dati, src/data/prodotti.json (solo i campi che non sono misure).
 *    Quando arrivano nuovi dati dalla ditta (DATI-DA-CHIEDERE.md) si scrivono lì e compaiono da soli.
 */
import prodotti from "@/data/prodotti.json";
import { SIZE_BY_WR, cutoffGHz } from "@/data/waveguides";
import { finishInOf, isFlexible, type Finish, type PartSpec, type PartType } from "@/data/configurator/types";
import { NOME_MATERIALE, guainaFissa, materialeDi } from "@/data/materiali";

export type SheetRow = { it: string; en: string; value: string };
export type SheetData = { product: { it: string; en: string }; config: SheetRow[]; tech: SheetRow[] };

type Campo = { it: string; en: string; unita: string };
type Riga = { misura?: string; misura2?: string; piano?: string; lunghezza?: number; angolo?: number; codice?: string; dati: Record<string, number | string> };
type Famiglia = { generali: Record<string, number | string>; righe: Riga[] };
const CAMPI = prodotti.campi as Record<string, Campo>;
const FAMIGLIE = prodotti.famiglie as unknown as Partial<Record<PartType, Famiglia>>;

/** Nomi del prodotto in italiano e in inglese (stessi del configuratore). */
export const PRODUCT: Record<PartType, [string, string]> = {
  twistable: ["Guida flessibile twistabile", "Twistable flexible waveguide"],
  seamless: ["Guida flessibile seamless", "Seamless flexible waveguide"],
  bend: ["Curva", "Bend"],
  twist: ["Twist", "Twist"],
  offset: ["Disassato", "Offset"],
  custom: ["Su disegno", "To your drawing"],
  straight: ["Tratto rigido", "Rigid straight section"],
  transition: ["Transizione", "Transition"],
  termination: ["Terminazione", "Termination"],
  pressure: ["Pressurizzatore", "Pressure section"],
  spacer: ["Spessore", "Spacer"],
};
const FINISH: Record<Finish, [string, string]> = {
  bright: ["Brillantatura", "Bright dip"],
  silver: ["Argentatura", "Silver plating"],
  painted: ["Verniciatura (colore su richiesta)", "Painting (colour on request)"],
  surtec: ["Surtec 650", "Surtec 650"],
  raw: ["Grezzo", "Untreated"],
  tin: ["Stagnatura", "Tin plating"],
  other: ["Altro (vedi note)", "Other (see notes)"],
};
const bi = ([a, b]: [string, string]) => (a === b ? a : `${a} / ${b}`);

/**
 * Campi di prodotti.json che sono misure geometriche o tolleranze del pezzo: NON vanno nel datasheet
 * (in più si salta ogni campo con unità «mm»).
 */
const NO_QUOTE = new Set(["rE", "rH", "rEdin", "rHdin", "ingombroGuaina", "tolleranzaLunghezza"]);

/** Numero con la virgola decimale (italiano), senza zeri inutili. */
export const fmtNum = (v: number, d = 2) => {
  const s = d ? v.toFixed(d).replace(/0+$/, "").replace(/\.$/, "") : String(Math.round(v));
  return s.replace(".", ",");
};

export type FieldInput = {
  spec: PartSpec;
  /** codice di configurazione (formato compatto), per i dati legati a un codice esatto (es. peso) */
  code: string;
  /** sigle ufficiali delle flange, es. "IEC-UBR 100"; f2 null = pezzo con una sola flangia */
  f1: string;
  f2: string | null;
  qty: number;
};

/** I dati di prodotti.json che valgono per questa configurazione: generali + righe che corrispondono. */
export function techValues(spec: PartSpec, code: string): Record<string, number | string> {
  const fam = FAMIGLIE[spec.type];
  if (!fam) return {};
  const out: Record<string, number | string> = { ...fam.generali };
  const pair = (r: Riga) => {
    if (!r.misura2) return !r.misura || r.misura === spec.wr;
    return (r.misura === spec.wr && r.misura2 === spec.wr2) || (r.misura === spec.wr2 && r.misura2 === spec.wr);
  };
  for (const r of fam.righe) {
    if (!pair(r)) continue;
    if (r.piano && r.piano !== (spec.plane ?? "E")) continue;
    if (r.lunghezza != null && r.lunghezza !== spec.length) continue;
    if (r.angolo != null && r.angolo !== (spec.angle ?? 90)) continue;
    if (r.codice && r.codice !== code) continue;
    Object.assign(out, r.dati);
  }
  // il rivestimento esiste solo se il cliente ha scelto la guaina
  if (!(isFlexible(spec.type) && (spec.jacket || guainaFissa(spec.type)))) {
    delete out.rivestimento;
    delete out.ingombroGuaina;
  }
  for (const k of Object.keys(out)) if (out[k] === null || out[k] === "") delete out[k];
  return out;
}

export function sheetData({ spec, code, f1, f2, qty }: FieldInput): SheetData {
  const size = SIZE_BY_WR.get(spec.wr);
  const size2 = spec.type === "transition" && spec.wr2 ? SIZE_BY_WR.get(spec.wr2) : undefined;
  const flex = isFlexible(spec.type);
  // materiale scelto nel configuratore (07/12/2026): Copper Alloy o Alluminio; flessibili sempre Copper Alloy
  const m = NOME_MATERIALE[materialeDi(spec)];
  const material: [string, string] = [m.it, m.en];
  const wg = (s: NonNullable<typeof size>) => `${s.wr.replace("-", "")} · ${s.iec} · ${s.wg}`;
  const plane = spec.plane === "H" ? "piano H / H-plane" : "piano E / E-plane";

  const config: (SheetRow | null)[] = [
    { it: "Tipo di prodotto", en: "Product type", value: bi(PRODUCT[spec.type]) },
    size ? { it: "Guida d’onda", en: "Waveguide", value: size2 ? `${wg(size)} → ${wg(size2)}` : wg(size) } : null,
    // valori scelti dal cliente nel configuratore: si scrivono come «richiesti», non come specifica del pezzo
    spec.type === "bend"
      ? { it: "Geometria richiesta", en: "Requested geometry", value: `${fmtNum(spec.angle ?? 90)}° · L1 ${fmtNum(spec.leg1 ?? 0)} mm · L2 ${fmtNum(spec.leg2 ?? 0)} mm · ${plane}` }
      : spec.length
        ? { it: spec.type === "spacer" ? "Spessore richiesto" : "Lunghezza richiesta", en: spec.type === "spacer" ? "Requested thickness" : "Requested length", value: `${fmtNum(spec.length)} mm` }
        : null,
    spec.type === "twist" ? { it: "Rotazione", en: "Rotation", value: `${fmtNum(spec.rotation ?? 90)}° ${spec.direction === "ccw" ? "sinistrorso / left-hand" : "destrorso / right-hand"}` } : null,
    spec.type === "offset" ? { it: "Disassamento richiesto", en: "Requested offset", value: `${fmtNum(spec.offset ?? 0)} mm · ${plane}` } : null,
    { it: "Flangia 1", en: "Flange 1", value: f1 },
    f2 ? { it: "Flangia 2", en: "Flange 2", value: f2 } : null,
    { it: "Materiale", en: "Material", value: bi(material) },
    { it: "Trattamento interno", en: "Inside finish", value: bi(FINISH[finishInOf(spec)]) },
    { it: "Trattamento esterno", en: "Outside finish", value: bi(FINISH[spec.finish]) },
    flex
      ? { it: "Guaina", en: "Jacket", value: guainaFissa(spec.type) ? "Gomma siliconica MIL-S-23586, inclusa / Silicone rubber MIL-S-23586, included" : spec.jacket ? "Sì / Yes" : "No" }
      : null,
    { it: "Quantità", en: "Quantity", value: `${qty} pz / pcs` },
  ];

  const v = techValues(spec, code);
  const tech: SheetRow[] = [];
  if (size) {
    const both = [size, size2].filter((s): s is NonNullable<typeof size> => Boolean(s));
    tech.push({ it: "Banda di frequenza", en: "Frequency range", value: both.map((s) => `${fmtNum(s.min)} – ${fmtNum(s.max)} GHz`).join(" → ") });
    tech.push({ it: "Frequenza di taglio TE10", en: "TE10 cut-off frequency", value: both.map((s) => `${fmtNum(cutoffGHz(s))} GHz`).join(" → ") });
  }
  for (const [key, campo] of Object.entries(CAMPI)) {
    const raw = v[key];
    if (raw == null) continue;
    // nessuna quota del pezzo: via i campi geometrici e tutto ciò che è in millimetri
    if (NO_QUOTE.has(key) || campo.unita === "mm") continue;
    const text = typeof raw === "number" ? fmtNum(raw) : raw;
    const unit = campo.unita && typeof raw === "number" ? ` ${campo.unita}` : "";
    tech.push({ it: campo.it, en: campo.en, value: `${text}${unit}` });
  }
  return { product: { it: PRODUCT[spec.type][0], en: PRODUCT[spec.type][1] }, config: config.filter((r): r is SheetRow => Boolean(r)), tech };
}

/** Numero del datasheet: DS-AAMMGG-HHMM (data e ora di generazione). */
export function sheetNumber(date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `DS-${String(date.getFullYear()).slice(-2)}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}
