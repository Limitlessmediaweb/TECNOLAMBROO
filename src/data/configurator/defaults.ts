import { SIZE_BY_WR, WR_LIST } from "@/data/waveguides";
import { TTG_PAIRS } from "@/data/catalogo-ditta";
import { partnerTransizione } from "@/data/transizioni";
import { conTrattamenti } from "@/data/materiali";

const WR_ORDER: readonly string[] = WR_LIST;
import { RIGID_GEOMETRY } from "@/data/rigid";
import { flangesFor, OTHER_FLANGE } from "@/data/flanges";
import { ALL_FINISHES, TREATMENTS, TYPE_DEF, type Finish, type Material, type PartSpec, type PartType, type Plane, type Treatment, type TwistDirection } from "./types";

/**
 * Valori di partenza di ogni tipo (modificabili dall'utente: non sono specifiche Tecnolambro).
 * Il raggio "standard" della curva non è un dato pubblicato: nel 3D e nel disegno si usa un raggio
 * indicativo (vedi visualBendRadius) e nel riferimento compare "R standard".
 */
export function defaultSpec(type: PartType, wr = "WR-90"): PartSpec {
  const flanges = flangesFor(wr);
  const base: PartSpec = {
    type,
    wr,
    f1: flanges[0]?.id ?? OTHER_FLANGE,
    f2: flanges[0]?.id ?? OTHER_FLANGE,
    finish: "raw",
    treatment: "none",
  };
  switch (type) {
    case "straight":
    case "pressure":
      return { ...base, length: 100 };
    case "termination":
      return { ...base, length: 70 };
    case "spacer":
      return { ...base, length: 10 };
    case "transition": {
      const wr2 = transitionPartners(wr)[0] ?? "WR-75";
      return { ...base, length: 100, wr2, f2: flangesFor(wr2)[0]?.id ?? OTHER_FLANGE };
    }
  }
  switch (TYPE_DEF[type].geometry) {
    case "length":
      return { ...base, length: 600 };
    case "bend":
      return { ...base, plane: "E", angle: 90, radius: null, leg1: 100, leg2: 100 };
    case "twist":
      return { ...base, rotation: 90, direction: "cw", length: 100 };
    case "offset":
      return { ...base, plane: "E", offset: 20, length: 150 };
    default:
      return { ...base, wr: "unknown" };
  }
}

/**
 * Misure con cui una transizione si può fare: solo le coppie a catalogo (src/data/transizioni.ts,
 * decisione del titolare del 07/12/2026).
 */
export function transitionPartners(wr: string): string[] {
  if (!WR_ORDER.includes(wr)) return [];
  return partnerTransizione(wr);
}
export function transitionHasSheet(wr: string, wr2: string | undefined): boolean {
  return TTG_PAIRS.some(([a, b]) => (a === wr && b === wr2) || (b === wr && a === wr2));
}

/**
 * Raggio indicativo per disegno e 3D quando il raggio è "standard": 2 volte la dimensione interna nel
 * piano di curvatura, mai sotto il raggio minimo reale della misura se l'ufficio tecnico l'ha fornito
 * (data/rigid.ts).
 */
export function visualBendRadius(spec: PartSpec): number {
  if (spec.radius) return spec.radius;
  const s = SIZE_BY_WR.get(spec.wr);
  if (!s) return 40;
  const geo = RIGID_GEOMETRY[spec.wr];
  const min = (spec.plane === "H" ? geo?.minRadiusH : geo?.minRadiusE) ?? 0;
  return Math.max(10, min, Math.round((spec.plane === "H" ? s.a : s.b) * 2));
}

/* -------------------------------------------------------- link condivisibile */

/**
 * La configurazione nell'URL, es. ?tipo=curva&piano=E&wr=90&ang=90&l1=100&l2=100&f1=UBR100&f2=UBR100
 * Chiavi italiane in entrambe le lingue (sono interne).
 */
export const TYPE_PARAM: Record<PartType, string> = {
  twistable: "twistabile",
  seamless: "seamless",
  bend: "curva",
  twist: "twist",
  offset: "disassato",
  custom: "disegno",
  straight: "tratto",
  transition: "transizione",
  termination: "terminazione",
  pressure: "pressurizzatore",
  spacer: "spessore",
};
const FINISH_PARAM: Record<Finish, string> = { raw: "grezza", bright: "brillantata", silver: "argentata", painted: "verniciata", surtec: "surtec650", tin: "stagnata", other: "altro" };
const TREATMENT_PARAM: Record<Treatment, string> = { none: "nessuno", galvanic: "galvanico", thermal: "termico" };

const invert = <T extends string>(m: Record<T, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<string, T>;
const TYPE_FROM: Record<string, PartType> = { ...invert(TYPE_PARAM), twistable: "twistable" as PartType, bends: "bend" as PartType, curve: "bend" as PartType };
const FINISH_FROM = invert(FINISH_PARAM);
const TREATMENT_FROM = invert(TREATMENT_PARAM);

export function specToParams(spec: PartSpec): URLSearchParams {
  const p = new URLSearchParams();
  p.set("tipo", TYPE_PARAM[spec.type]);
  if (spec.wr !== "unknown") p.set("wr", spec.wr.replace("WR-", ""));
  const geo = TYPE_DEF[spec.type].geometry;
  if (geo === "bend") {
    p.set("piano", spec.plane ?? "E");
    p.set("ang", String(spec.angle ?? 90));
    p.set("r", spec.radius ? String(spec.radius) : "std");
    p.set("l1", String(spec.leg1 ?? 100));
    p.set("l2", String(spec.leg2 ?? 100));
  }
  if (geo === "twist") {
    p.set("rot", String(spec.rotation ?? 90));
    p.set("dir", spec.direction === "ccw" ? "sinistrorso" : "destrorso");
  }
  if (geo === "offset") {
    p.set("piano", spec.plane ?? "E");
    p.set("x", String(spec.offset ?? 20));
  }
  if (geo === "length" || geo === "twist" || geo === "offset") p.set("l", String(spec.length ?? 600));
  if (geo !== "custom") {
    p.set("f1", spec.f1);
    p.set("f2", spec.f2);
    p.set("fin", FINISH_PARAM[spec.finish]);
    if (spec.finishIn) p.set("fint", FINISH_PARAM[spec.finishIn]);
    p.set("tr", TREATMENT_PARAM[spec.treatment]);
    if (spec.jacket) p.set("guaina", "si");
    if (spec.wr2) p.set("wr2", spec.wr2.replace("WR-", ""));
    if (spec.material === "al") p.set("mat", "alluminio");
  }
  return p;
}

const num = (v: string | null, min: number, max: number): number | undefined => {
  if (v == null || v === "") return undefined;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
};

/** Legge una configurazione dall'URL (accetta anche i link della v2: ?tipo=twistable&misura=WR-90). */
export function specFromParams(p: URLSearchParams): PartSpec | null {
  const tipo = p.get("tipo");
  const type = tipo ? TYPE_FROM[tipo] : undefined;
  const wrRaw = p.get("wr") ?? p.get("misura")?.replace("WR-", "") ?? null;
  const wr = wrRaw && SIZE_BY_WR.has(`WR-${wrRaw}`) ? `WR-${wrRaw}` : undefined;
  if (!type && !wr) return null;
  const spec = defaultSpec(type ?? "twistable", wr ?? "WR-90");
  const plane = p.get("piano");
  if (plane === "E" || plane === "H") spec.plane = plane as Plane;
  spec.angle = num(p.get("ang"), 1, 180) ?? spec.angle;
  if (p.get("r") && p.get("r") !== "std") spec.radius = num(p.get("r"), 1, 5000) ?? spec.radius;
  spec.leg1 = num(p.get("l1"), 0, 5000) ?? spec.leg1;
  spec.leg2 = num(p.get("l2"), 0, 5000) ?? spec.leg2;
  spec.rotation = num(p.get("rot"), 1, 360) ?? spec.rotation;
  if (p.get("dir")) spec.direction = (/^(sinistrorso|anti)/.test(p.get("dir") ?? "") ? "ccw" : "cw") as TwistDirection; // "anti…": link vecchi
  spec.offset = num(p.get("x"), 0, 2000) ?? spec.offset;
  spec.length = num(p.get("l"), 1, 100000) ?? spec.length;
  const f1 = p.get("f1");
  const f2 = p.get("f2");
  if (f1 && /^[A-Za-z0-9-]{2,20}$/.test(f1)) spec.f1 = f1;
  if (f2 && /^[A-Za-z0-9-]{2,20}$/.test(f2)) spec.f2 = f2;
  const fin = FINISH_FROM[p.get("fin") ?? ""];
  if (fin && ALL_FINISHES.includes(fin)) spec.finish = fin;
  const fint = FINISH_FROM[p.get("fint") ?? ""];
  if (fint && ALL_FINISHES.includes(fint) && fint !== "painted") spec.finishIn = fint;
  if (spec.type === "transition") {
    const w2 = p.get("wr2");
    if (w2 && transitionPartners(spec.wr).includes(`WR-${w2}`)) spec.wr2 = `WR-${w2}`;
    else spec.wr2 = transitionPartners(spec.wr)[0];
  }
  // link vecchi (prima del 07/12/2026): il Surtec 650 voleva dire alluminio
  if (p.get("mat") === "alluminio" || (!p.get("mat") && (spec.finish === "surtec" || spec.finishIn === "surtec"))) spec.material = "al" as Material;
  const tr = TREATMENT_FROM[p.get("tr") ?? ""];
  if (tr && TREATMENTS.includes(tr)) spec.treatment = tr;
  if (p.get("guaina") === "si" && (spec.type === "twistable" || spec.type === "seamless")) spec.jacket = 1;
  // materiale e trattamenti dentro le regole del pezzo (src/data/materiali.ts)
  return conTrattamenti(spec);
}
