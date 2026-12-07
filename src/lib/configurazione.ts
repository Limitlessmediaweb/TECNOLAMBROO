/**
 * Regole del configuratore semplice (parte A, 02/12/2026): quali prodotti, misure, flange e finiture
 * si possono combinare, valori di partenza, codice del pezzo e configurazione nell'indirizzo.
 * I dati sono in src/data/{prodotti,flange,finiture,wr}.ts; i tipi in src/data/types.ts (contratto comune).
 */
import type { Configurazione, Mm, OpzioneFinitura, Prodotto } from "@/data/types";
import { FAMIGLIE, PRODOTTI, REGOLE_PARAMETRI, type RegolaParametro } from "@/data/prodotti";
import { FLANGE, flangiaUsabile, type FlangiaDati } from "@/data/flange";
import { FINITURE, FINITURE_DEFAULT, finituraPerFamiglia, type FinituraDati } from "@/data/finiture";
import { WR, type SezioneWR } from "@/data/wr";
import { famigliaAttiva } from "@/data/famiglie-attive";

export const PRODOTTI_ATTIVI: readonly Prodotto[] = PRODOTTI.filter((p) => famigliaAttiva(p.famiglia) && p.misureWR.length > 0);
export const FAMIGLIE_CON_PRODOTTI = FAMIGLIE.filter((f) => PRODOTTI_ATTIVI.some((p) => p.famiglia === f.id));

const WR_MAP = new Map(WR.map((w) => [w.id, w]));
const FLANGE_MAP = new Map(FLANGE.map((f) => [f.id, f]));
const FINITURE_MAP = new Map(FINITURE.map((f) => [f.id, f]));

export const prodotto = (id: string): Prodotto | undefined => PRODOTTI_ATTIVI.find((p) => p.id === id);
export const sezione = (wr: string): SezioneWR | undefined => WR_MAP.get(wr);
export const flangia = (id: string | undefined): FlangiaDati | undefined => (id ? FLANGE_MAP.get(id) : undefined);
export const finitura = (id: string): OpzioneFinitura | undefined => FINITURE_MAP.get(id);

/** Misure del prodotto nell'ordine della tabella WR (dalla più alta in frequenza). */
export function misurePer(p: Prodotto): SezioneWR[] {
  return WR.filter((w) => p.misureWR.includes(w.id));
}

/** Pezzi con una sola flangia (terminazioni/carichi): la seconda bocca è chiusa. */
export function unaSolaFlangia(p: Prodotto): boolean {
  return p.parametri.bocche === 1;
}

/** Misura della guida sul lato B (transizioni: seconda misura nei parametri). */
export function wrLatoB(cfg: Configurazione): string {
  const w2 = cfg.parametri.wr2;
  return typeof w2 === "string" && w2 ? w2 : cfg.wr;
}

/** SOLO le flange compatibili: previste per il prodotto E fatte per quella misura. */
export function flangePer(p: Prodotto, wr: string): FlangiaDati[] {
  const list = FLANGE.filter((f) => flangiaUsabile(f) && p.flangeCompatibili.includes(f.id) && f.perWR.includes(wr));
  // prima le IEC / EIA di uso comune, poi le MIL-DTL-3922 (stesse quote, varianti di materiale)
  return [...list.filter((f) => !isMil(f)), ...list.filter(isMil)];
}

/** Flange MIL-DTL-3922: nel configuratore stanno dietro «Mostra altre». */
export const isMil = (f: FlangiaDati): boolean => f.famigliaNorma.startsWith("MIL");

/** Finiture di una zona e tipo che si possono scegliere per il prodotto. */
export function finiturePer(zona: OpzioneFinitura["zona"], tipo: OpzioneFinitura["tipo"], p?: Prodotto): FinituraDati[] {
  return FINITURE.filter((f) => f.zona === zona && f.tipo === tipo && (!p || finituraPerFamiglia(f, p.famiglia)));
}

const GRUPPI_FIN: readonly [OpzioneFinitura["zona"], OpzioneFinitura["tipo"]][] = [
  ["interno", "trattamento"],
  ["esterno", "trattamento"],
  ["esterno", "verniciatura"],
  ["esterno", "rivestimento"],
];

/** Finiture di partenza ammesse per il prodotto: quelle comuni, altrimenti la prima del gruppo. */
export function finitureDefault(p: Prodotto): { interne: string[]; esterne: string[] } {
  const scelte = GRUPPI_FIN.map(([zona, tipo]) => {
    const opts = finiturePer(zona, tipo, p);
    const comune = [...FINITURE_DEFAULT.interne, ...FINITURE_DEFAULT.esterne].find((id) => opts.some((o) => o.id === id));
    return { zona, id: comune ?? opts[0]?.id };
  }).filter((x): x is { zona: OpzioneFinitura["zona"]; id: string } => Boolean(x.id));
  return { interne: scelte.filter((x) => x.zona === "interno").map((x) => x.id), esterne: scelte.filter((x) => x.zona === "esterno").map((x) => x.id) };
}

/** Tiene solo le finiture ammesse per il prodotto; i gruppi rimasti vuoti tornano al valore di partenza. */
export function conFiniture(p: Prodotto, cfg: Configurazione): Configurazione {
  const def = finitureDefault(p);
  const fix = (lista: string[], zona: OpzioneFinitura["zona"]) =>
    GRUPPI_FIN.filter(([z]) => z === zona).flatMap(([z, tipo]) => {
      const opts = finiturePer(z, tipo, p);
      const scelta = lista.find((id) => opts.some((o) => o.id === id));
      return scelta ? [scelta] : [...def.interne, ...def.esterne].filter((id) => opts.some((o) => o.id === id));
    });
  return { ...cfg, finitureInterne: fix(cfg.finitureInterne, "interno"), finitureEsterne: fix(cfg.finitureEsterne, "esterno") };
}

/** Regole dei parametri del prodotto (lunghezza, angolo, …), senza la misura del lato B e le bocche. */
export function regolePer(p: Prodotto): [string, RegolaParametro][] {
  return Object.entries(REGOLE_PARAMETRI[p.id] ?? {});
}

export function haVerso(p: Prodotto): boolean {
  return p.parametri.verso === "destrorso" || p.parametri.verso === "sinistrorso";
}

function primaMisura(p: Prodotto, preferita?: string): string {
  const ms = misurePer(p).map((w) => w.id);
  if (preferita && ms.includes(preferita)) return preferita;
  return ms.includes("WR-90") ? "WR-90" : (ms[0] ?? p.misureWR[0]);
}

/** Parametri di partenza del prodotto: le scelte comuni già impostate. */
function parametriDefault(p: Prodotto, wr: string): Record<string, Mm | string> {
  const out: Record<string, Mm | string> = {};
  for (const [k, v] of Object.entries(p.parametri)) {
    if (k === "bocche" || k === "verso") continue;
    out[k] = v;
  }
  const r2 = REGOLE_PARAMETRI[p.id]?.wr2;
  if (r2 && r2.tipo === "scelta") {
    const altre = r2.valori.map(String).filter((x) => x !== wr);
    out.wr2 = altre[0] ?? wr;
  }
  return out;
}

/** Configurazione di partenza del prodotto (misura WR-90 se c'è, flange e finiture comuni). */
export function configDefault(p: Prodotto, wrPreferita?: string): Configurazione {
  const wr = primaMisura(p, wrPreferita);
  const base: Configurazione = {
    prodottoId: p.id,
    wr,
    parametri: parametriDefault(p, wr),
    finitureInterne: finitureDefault(p).interne,
    finitureEsterne: finitureDefault(p).esterne,
    ...(haVerso(p) ? { verso: p.parametri.verso as "destrorso" | "sinistrorso" } : {}),
  };
  return conFlange(p, base);
}

/** Tiene le flange scelte se ancora compatibili, altrimenti mette la prima compatibile. */
export function conFlange(p: Prodotto, cfg: Configurazione): Configurazione {
  const la = flangePer(p, cfg.wr);
  const lb = flangePer(p, wrLatoB(cfg));
  const flangiaA = cfg.flangiaA && la.some((f) => f.id === cfg.flangiaA) ? cfg.flangiaA : la[0]?.id;
  const flangiaB = unaSolaFlangia(p) ? undefined : cfg.flangiaB && lb.some((f) => f.id === cfg.flangiaB) ? cfg.flangiaB : (lb.find((f) => f.id === flangiaA)?.id ?? lb[0]?.id);
  return { ...cfg, flangiaA, flangiaB };
}

/** Cambio di misura: parametri che dipendono dalla misura e flange si riallineano. */
export function cambiaMisura(p: Prodotto, cfg: Configurazione, wr: string): Configurazione {
  const parametri = { ...cfg.parametri };
  const r2 = REGOLE_PARAMETRI[p.id]?.wr2;
  if (r2 && r2.tipo === "scelta" && parametri.wr2 === wr) parametri.wr2 = r2.valori.map(String).find((x) => x !== wr) ?? wr;
  return conFlange(p, { ...cfg, wr, parametri });
}

export function parametroValido(r: RegolaParametro, v: Mm | string | undefined): boolean {
  if (r.tipo === "scelta") return v !== undefined && r.valori.map(String).includes(String(v));
  return typeof v === "number" && Number.isFinite(v) && v >= r.min && v <= r.max;
}

/** Ogni passo è a posto? (indice: 0 prodotto, 1 misura, 2 flange, 3 finiture, 4 riepilogo) */
export function passoValido(p: Prodotto | undefined, cfg: Configurazione, passo: number): boolean {
  if (!p) return false;
  if (passo === 0) return true;
  if (passo === 1) return p.misureWR.includes(cfg.wr) && regolePer(p).every(([k, r]) => parametroValido(r, cfg.parametri[k])) && (!haVerso(p) || Boolean(cfg.verso));
  if (passo === 2) {
    const okA = flangePer(p, cfg.wr).some((f) => f.id === cfg.flangiaA);
    const okB = unaSolaFlangia(p) || flangePer(p, wrLatoB(cfg)).some((f) => f.id === cfg.flangiaB);
    return okA && okB;
  }
  if (passo === 3) return GRUPPI_FIN.every(([zona, tipo]) => {
    const opts = finiturePer(zona, tipo, p);
    const lista = zona === "interno" ? cfg.finitureInterne : cfg.finitureEsterne;
    return !opts.length || lista.some((id) => opts.some((o) => o.id === id));
  });
  return [0, 1, 2, 3].every((i) => passoValido(p, cfg, i));
}

const corto = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

/** Sigle brevi dei prodotti nel codice (solo per il codice di configurazione). */
const SIGLA: Record<string, string> = { dritto: "DR", "curva-e": "CE", "curva-h": "CH", twist: "TW", disassato: "DS", twistabile: "FT", seamless: "FS", terminazione: "TE", pressurizzatore: "PR", spessore: "SP" };
const siglaProdotto = (id: string) => SIGLA[id] ?? (id.startsWith("transizione") ? "TT" : corto(id).slice(0, 4));
/** Lettera del trattamento (I = interno, E = esterno): B brillantatura, S argento, T stagno, P Surtec 650, U nessuno. */
const TRATT: Record<string, string> = { brillantatura: "B", argentatura: "S", stagnatura: "T", surtec650: "P", "nessun-trattamento": "U" };

/**
 * Codice del pezzo, a blocchi: TL-<prodotto>-<misura>[-<misura B>]-<flangia A>[-<flangia B>]-<parametri>[-RH|LH]-I<int>E<est>[K][SR].
 * Esempio: TL-TW-WR90-UBR100-UBR100-A90-L100-RH-ISES. È un codice di configurazione (non di magazzino):
 * il codice definitivo arriva con l'offerta.
 */
export function codicePezzo(cfg: Configurazione): string {
  const parts = ["TL", siglaProdotto(cfg.prodottoId), corto(cfg.wr)];
  const w2 = wrLatoB(cfg);
  if (w2 !== cfg.wr) parts.push(corto(w2));
  if (cfg.flangiaA) parts.push(corto(cfg.flangiaA));
  if (cfg.flangiaB) parts.push(corto(cfg.flangiaB));
  const lettere: Record<string, string> = { lunghezza: "L", angolo: "A", gamba1: "G", gamba2: "G", spostamento: "S", spessore: "T" };
  for (const [k, v] of Object.entries(cfg.parametri)) {
    if (k === "wr2" || typeof v !== "number") continue;
    parts.push(`${lettere[k] ?? k.slice(0, 1).toUpperCase()}${String(v).replace(".", "")}`);
  }
  if (cfg.verso) parts.push(cfg.verso === "destrorso" ? "RH" : "LH");
  const tr = (lista: string[], zona: string) => TRATT[lista.find((id) => id.startsWith(`${zona}-`))?.slice(zona.length + 1) ?? ""] ?? "";
  let fin = `I${tr(cfg.finitureInterne, "interno")}E${tr(cfg.finitureEsterne, "esterno")}`;
  if (cfg.finitureEsterne.includes("verniciatura")) fin += "K";
  if (cfg.finitureEsterne.includes("rivestimento-silicone")) fin += "SR";
  parts.push(fin);
  return parts.join("-");
}

/* ------------------------------------------------- configurazione nell'indirizzo */

export function cfgInParams(cfg: Configurazione): string {
  const q = new URLSearchParams();
  q.set("p", cfg.prodottoId);
  q.set("wr", cfg.wr);
  for (const [k, v] of Object.entries(cfg.parametri)) q.set(`x.${k}`, String(v));
  if (cfg.flangiaA) q.set("fa", cfg.flangiaA);
  if (cfg.flangiaB) q.set("fb", cfg.flangiaB);
  if (cfg.finitureInterne.length) q.set("fi", cfg.finitureInterne.join(","));
  if (cfg.finitureEsterne.length) q.set("fe", cfg.finitureEsterne.join(","));
  if (cfg.verso) q.set("verso", cfg.verso);
  return q.toString();
}

/** Configurazione da un link condiviso: tutto quello che non è compatibile torna al valore di partenza. */
export function cfgDaParams(q: URLSearchParams): Configurazione | null {
  const p = prodotto(q.get("p") ?? "");
  if (!p) return null;
  let cfg = configDefault(p, q.get("wr") ?? undefined);
  const parametri = { ...cfg.parametri };
  for (const [k, r] of regolePer(p)) {
    const raw = q.get(`x.${k}`);
    if (raw == null) continue;
    const v = r.tipo === "numero" ? Number(raw) : r.valori.find((x) => String(x) === raw);
    if (v !== undefined && parametroValido(r, v)) parametri[k] = v;
  }
  const fi = (q.get("fi") ?? "").split(",").filter((id) => finitura(id)?.zona === "interno");
  const fe = (q.get("fe") ?? "").split(",").filter((id) => finitura(id)?.zona === "esterno");
  const verso = q.get("verso");
  cfg = conFiniture(p, {
    ...cfg,
    parametri,
    flangiaA: q.get("fa") ?? cfg.flangiaA,
    flangiaB: q.get("fb") ?? cfg.flangiaB,
    finitureInterne: fi.length ? fi : cfg.finitureInterne,
    finitureEsterne: fe.length ? fe : cfg.finitureEsterne,
    ...(haVerso(p) && (verso === "destrorso" || verso === "sinistrorso") ? { verso } : {}),
  });
  return conFlange(p, cfg);
}
