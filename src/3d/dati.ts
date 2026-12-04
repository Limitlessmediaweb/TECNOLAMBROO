/**
 * UNICO punto in cui il motore 3D prende i dati. Oggi: dati di prova in __fixtures__.
 * Domani (unione con la parte A): cambiare SOLO i quattro import qui sotto con
 *   @/data/prodotti · @/data/flange · @/data/finiture · @/data/wr   (stessi nomi: PRODOTTI, FLANGE, FINITURE, WR)
 * Il resto del codice in src/3d/ non va toccato: `catalogoDa` accetta già la forma dei dati veri
 * (misura con `id` al posto di `wr`, parete `null`, flange con forma / latoB / quote E-F-G-H).
 * Vedi DUBBI-B.md, «Passaggio ai dati veri».
 */
import type { Configurazione, Flangia, Mm, OpzioneFinitura, Prodotto } from "@/data/types";
import { PRODOTTI } from "@/data/prodotti";
import { FLANGE } from "@/data/flange";
import { FINITURE } from "@/data/finiture";
import { WR } from "@/data/wr";
import { PREFISSO_FLANGIA, type Catalogo, type SezioneWR } from "./tipi";

/** Una misura come la dà la parte A (`id`) o come nei dati di prova (`wr`); la parete può mancare. */
export type MisuraGrezza = { id?: string; wr?: string; a: Mm; b: Mm; parete?: Mm | null };

/**
 * Spessore di parete nominale EIA (MIL-DTL-85) quando il dato non c'è: 0.040" fino a WR-62,
 * 0.050" WR-75/90, 0.064" fino a WR-229, 0.080" fino a WR-430, 0.125" oltre. Finisce negli avvisi.
 */
export function pareteNominale(a: Mm): Mm {
  if (a <= 16) return 1.02;
  if (a <= 23) return 1.27;
  if (a <= 60) return 1.63;
  if (a <= 110) return 2.03;
  return 3.18;
}

export function catalogoDa(d: { prodotti: readonly Prodotto[]; flange: readonly Flangia[]; finiture: readonly OpzioneFinitura[]; wr: readonly MisuraGrezza[] }): Catalogo {
  const wr = d.wr.map((s): SezioneWR => {
    const manca = s.parete === null || s.parete === undefined || !(s.parete > 0);
    return { wr: s.wr ?? s.id ?? "", a: s.a, b: s.b, parete: manca ? pareteNominale(s.a) : (s.parete as number), pareteDerivata: manca };
  });
  // flange senza spessore nei dati: nel 3D (generico, senza quote) prendono uno spessore proporzionato al lato
  const flange = d.flange.map((f) => (f.spessore > 0 ? f : { ...f, spessore: spessoreGenerico(f.lato ?? f.diametroEsterno ?? 0) }));
  return { prodotti: d.prodotti, flange, finiture: d.finiture, wr };
}

/** Spessore di una flangia quando il dato manca: circa il 7% del lato, tra 4 e 16 mm. Serve solo alla forma del 3D. */
export function spessoreGenerico(lato: Mm): Mm {
  return Math.min(16, Math.max(4, Math.round(lato * 0.07 * 2) / 2));
}

export const CATALOGO: Catalogo = catalogoDa({ prodotti: PRODOTTI, flange: FLANGE, finiture: FINITURE, wr: WR });

/** "WR-90", "WR90", "wr 90" → stessa chiave. */
const chiave = (wr: string) => wr.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function sezioneDi(cat: Catalogo, wr: string): SezioneWR | undefined {
  return cat.wr.find((s) => chiave(s.wr) === chiave(wr));
}
export function prodottoDi(cat: Catalogo, id: string): Prodotto | undefined {
  return cat.prodotti.find((p) => p.id === id);
}
export function flangiaDi(cat: Catalogo, id: string | undefined): Flangia | undefined {
  return id ? cat.flange.find((f) => f.id === id) : undefined;
}
export function finituraDi(cat: Catalogo, id: string): OpzioneFinitura | undefined {
  return cat.finiture.find((f) => f.id === id);
}

/** Una flangia si può disegnare solo se ha lo spessore e almeno una misura nota. */
export function flangiaDisegnabile(cat: Catalogo, f: Flangia): boolean {
  return f.spessore > 0 && Boolean(f.lato || f.diametroEsterno) && f.perWR.some((m) => sezioneDi(cat, m));
}

/** Flange del prodotto montabili sulla misura data. */
export function flangePer(cat: Catalogo, prodotto: Prodotto, wr: string): Flangia[] {
  return prodotto.flangeCompatibili
    .map((id) => flangiaDi(cat, id))
    .filter((f): f is Flangia => Boolean(f) && flangiaDisegnabile(cat, f!) && f!.perWR.some((x) => chiave(x) === chiave(wr)));
}

/** Pezzo con una sola flangia (terminazioni): parametro `bocche: 1` o famiglia delle terminazioni. */
export function unaSolaFlangia(prodotto: Prodotto): boolean {
  return Number(prodotto.parametri.bocche) === 1 || /termin|carico|load/i.test(prodotto.famiglia);
}

/** Configurazione di partenza di un prodotto: WR-90 se c'è, prima flangia compatibile, nessuna finitura. */
export function configurazioneBase(cat: Catalogo, prodotto: Prodotto, wr?: string): Configurazione {
  const misure = prodotto.misureWR.filter((m) => sezioneDi(cat, m));
  const scelta = wr ?? misure.find((m) => chiave(m) === "WR90" && flangePer(cat, prodotto, m).length) ?? misure.find((m) => flangePer(cat, prodotto, m).length) ?? misure[0] ?? prodotto.misureWR[0];
  const flange = flangePer(cat, prodotto, scelta);
  // transizione: la flangia B è della misura del lato B (parametro wr2)
  const wr2 = typeof prodotto.parametri.wr2 === "string" ? prodotto.parametri.wr2 : undefined;
  const flangeB = wr2 ? flangePer(cat, prodotto, wr2) : flange;
  return { prodottoId: prodotto.id, wr: scelta, parametri: {}, flangiaA: flange[0]?.id, flangiaB: unaSolaFlangia(prodotto) ? undefined : flangeB[0]?.id, finitureInterne: [], finitureEsterne: [] };
}

/** Configurazione per vedere una flangia da sola. */
export function configurazioneFlangia(cat: Catalogo, flangia: Flangia): Configurazione {
  const wr = flangia.perWR.find((m) => sezioneDi(cat, m)) ?? flangia.perWR[0];
  return { prodottoId: PREFISSO_FLANGIA + flangia.id, wr, parametri: {}, finitureInterne: [], finitureEsterne: [] };
}

export type Voce = { id: string; tipo: "prodotto" | "flangia"; nome: string; config: Configurazione };

/**
 * Tutti i pezzi e tutte le flange disegnabili, con la configurazione di partenza: miniature, PDF e
 * pagina di prova. Le flange senza spessore o senza misure sono in `flangeNonDisegnabili`.
 */
export function elenco(cat: Catalogo = CATALOGO): Voce[] {
  return [
    ...cat.prodotti.filter((p) => p.misureWR.some((m) => sezioneDi(cat, m))).map((p) => ({ id: p.id, tipo: "prodotto" as const, nome: p.nome, config: configurazioneBase(cat, p) })),
    ...cat.flange.filter((f) => flangiaDisegnabile(cat, f)).map((f) => ({ id: f.id, tipo: "flangia" as const, nome: f.nome, config: configurazioneFlangia(cat, f) })),
  ];
}
export function flangeNonDisegnabili(cat: Catalogo = CATALOGO): Flangia[] {
  return cat.flange.filter((f) => !flangiaDisegnabile(cat, f));
}

/** Nome del file dei download: l'id com'è, senza i caratteri non ammessi nei nomi di file. */
export function idFile(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-|-$/g, "");
}
