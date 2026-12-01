/**
 * Lettura dei parametri di un prodotto: i valori arrivano SEMPRE da Prodotto.parametri e
 * Configurazione.parametri (la configurazione vince). Qui ci sono solo i nomi accettati.
 * Se un parametro manca si usa un valore derivato dalla sezione della guida e lo si segnala negli avvisi.
 */
import type { Mm } from "@/data/types";

type Valori = Record<string, Mm | string>;

/** Nome canonico → sinonimi accettati (anche in inglese, come nel vecchio configuratore). */
const SINONIMI: Record<string, string[]> = {
  materiale: ["materiale", "material"],
  lunghezza: ["lunghezza", "length", "L", "lunghezzaTotale"],
  angolo: ["angolo", "angle", "angoloCurva"],
  raggio: ["raggio", "radius", "R", "raggioCurvatura"],
  gambaA: ["gambaA", "gamba1", "leg1", "trattoA"],
  gambaB: ["gambaB", "gamba2", "leg2", "trattoB"],
  piano: ["piano", "plane"],
  // nei dati veri l'angolo del twist si chiama «angolo»
  rotazione: ["rotazione", "rotation", "angoloTwist", "twist", "angolo"],
  torsione: ["torsione"],
  passo: ["passo", "pitch", "passoOnda"],
  altezzaOnda: ["altezzaOnda", "onda", "corrugazione"],
  wr2: ["wr2", "wrB", "misuraB"],
  disassamento: ["disassamento", "offset", "spostamento"],
  diametroAttacco: ["diametroAttacco", "attaccoDiametro"],
  altezzaAttacco: ["altezzaAttacco", "attaccoAltezza"],
  spessore: ["spessore", "thickness"],
  parete: ["parete", "wall", "spessoreParete"],
};

const numero = (v: Mm | string | undefined): number | undefined => {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const n = Number(v.replace(",", ".").replace(/[^\d.+-]/g, ""));
  return v.trim() !== "" && Number.isFinite(n) ? n : undefined;
};

export class Parametri {
  readonly avvisi: string[] = [];
  private readonly valori: Valori;

  constructor(...sorgenti: (Valori | undefined)[]) {
    this.valori = Object.assign({}, ...sorgenti.filter(Boolean));
  }

  private grezzo(nome: string): Mm | string | undefined {
    for (const k of SINONIMI[nome] ?? [nome]) if (this.valori[k] !== undefined && this.valori[k] !== "") return this.valori[k];
    return undefined;
  }

  ha(nome: string): boolean {
    return this.grezzo(nome) !== undefined;
  }

  /** Numero in mm (o gradi). `derivato` si usa solo se il parametro manca, e finisce negli avvisi. */
  num(nome: string, derivato: number, min = 0): number {
    const n = numero(this.grezzo(nome));
    if (n === undefined) {
      this.avvisi.push(`parametro «${nome}» mancante: usato ${Math.round(derivato * 100) / 100} (derivato dalla sezione)`);
      return derivato;
    }
    if (n < min) {
      this.avvisi.push(`parametro «${nome}» = ${n} sotto il minimo ${min}: usato ${min}`);
      return min;
    }
    return n;
  }

  /** Numero facoltativo: undefined se manca (nessun avviso). */
  opz(nome: string): number | undefined {
    return numero(this.grezzo(nome));
  }

  testo(nome: string): string | undefined {
    const v = this.grezzo(nome);
    return v === undefined ? undefined : String(v);
  }
}

export type Famiglia = "diritta" | "curva" | "twist" | "flessibile" | "twistabile" | "transizione" | "terminazione" | "pressurizzatore" | "disassato" | "spessore";

const semplice = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * Piano di una curva o di un disassato dal testo: "curva-h", "Curva piano H", "h-plane" → "H".
 * Conta solo «piano E/H», «E/H-plane» o una E/H finale dopo un trattino: una «e» congiunzione no.
 */
export function pianoDi(testo: string): "E" | "H" | undefined {
  const f = semplice(testo);
  if (/piano[\s-]?h($|[^a-z])|h[\s-]?plane|[-_]h$|^h$/.test(f)) return "H";
  if (/piano[\s-]?e($|[^a-z])|e[\s-]?plane|[-_]e$|^e$/.test(f)) return "E";
  return undefined;
}

/** Riconosce la famiglia dal testo di Prodotto.famiglia (italiano o inglese). */
export function famigliaDi(testo: string): { famiglia: Famiglia; piano?: "E" | "H"; riconosciuta: boolean } {
  const f = semplice(testo);
  const piano = pianoDi(testo);
  const esito = (famiglia: Famiglia) => ({ famiglia, piano, riconosciuta: true });
  if (/twistab/.test(f)) return esito("twistabile");
  if (/fless|flex|seamless/.test(f)) return esito("flessibile");
  if (/twist|torsion|ritort/.test(f)) return esito("twist");
  if (/curv|bend|gomit/.test(f)) return esito("curva");
  if (/transiz|transition|ttg|riduz/.test(f)) return esito("transizione");
  if (/termin|carico|load/.test(f)) return esito("terminazione");
  if (/pressur/.test(f)) return esito("pressurizzatore");
  if (/disass|offset/.test(f)) return esito("disassato");
  if (/spessor|spacer|shim/.test(f)) return esito("spessore");
  if (/dirit|dritt|rigid|straight|tratto|tgr/.test(f)) return esito("diritta");
  return { famiglia: "diritta", piano, riconosciuta: false };
}

/** 22,86 · 150 · 4,3 — fino a due decimali, virgola italiana. */
export function fmt(n: number): string {
  return (Math.round(n * 100) / 100).toString().replace(".", ",");
}
