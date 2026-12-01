/**
 * UNICO punto in cui il motore 3D prende i dati. Oggi: dati di prova in __fixtures__.
 * Domani (unione con la parte A): cambiare SOLO i quattro import qui sotto con
 *   src/data/prodotti.ts · src/data/flange.ts · src/data/finiture.ts · src/data/wr.ts
 * Il resto del codice in src/3d/ non va toccato. Vedi DUBBI-B.md, «Passaggio ai dati veri».
 */
import type { Configurazione, Flangia, OpzioneFinitura, Prodotto } from "@/data/types";
import { PRODOTTI } from "./__fixtures__/prodotti";
import { FLANGE } from "./__fixtures__/flange";
import { FINITURE } from "./__fixtures__/finiture";
import { WR } from "./__fixtures__/wr";
import { PREFISSO_FLANGIA, type Catalogo, type SezioneWR } from "./tipi";

export const CATALOGO: Catalogo = { prodotti: PRODOTTI, flange: FLANGE, finiture: FINITURE, wr: WR };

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

/** Flange del prodotto montabili sulla misura data. */
export function flangePer(cat: Catalogo, prodotto: Prodotto, wr: string): Flangia[] {
  return prodotto.flangeCompatibili
    .map((id) => flangiaDi(cat, id))
    .filter((f): f is Flangia => Boolean(f) && f!.perWR.some((x) => chiave(x) === chiave(wr)));
}

/** Configurazione di partenza di un prodotto: WR-90 se c'è, prima flangia compatibile, nessuna finitura. */
export function configurazioneBase(cat: Catalogo, prodotto: Prodotto, wr?: string): Configurazione {
  const misure = prodotto.misureWR.filter((m) => sezioneDi(cat, m));
  const scelta = wr ?? misure.find((m) => chiave(m) === "WR90" && flangePer(cat, prodotto, m).length) ?? misure.find((m) => flangePer(cat, prodotto, m).length) ?? misure[0] ?? prodotto.misureWR[0];
  const flange = flangePer(cat, prodotto, scelta);
  // transizione: la flangia B è della misura del lato B (parametro wr2)
  const wr2 = typeof prodotto.parametri.wr2 === "string" ? prodotto.parametri.wr2 : undefined;
  const flangeB = wr2 ? flangePer(cat, prodotto, wr2) : flange;
  return { prodottoId: prodotto.id, wr: scelta, parametri: {}, flangiaA: flange[0]?.id, flangiaB: flangeB[0]?.id, finitureInterne: [], finitureEsterne: [] };
}

/** Configurazione per vedere una flangia da sola. */
export function configurazioneFlangia(cat: Catalogo, flangia: Flangia): Configurazione {
  const wr = flangia.perWR.find((m) => sezioneDi(cat, m)) ?? flangia.perWR[0];
  return { prodottoId: PREFISSO_FLANGIA + flangia.id, wr, parametri: {}, finitureInterne: [], finitureEsterne: [] };
}

export type Voce = { id: string; tipo: "prodotto" | "flangia"; nome: string; config: Configurazione };

/** Tutti i pezzi e tutte le flange, con la configurazione di partenza: miniature, PDF e pagina di prova. */
export function elenco(cat: Catalogo = CATALOGO): Voce[] {
  return [
    ...cat.prodotti.map((p) => ({ id: p.id, tipo: "prodotto" as const, nome: p.nome, config: configurazioneBase(cat, p) })),
    ...cat.flange.map((f) => ({ id: f.id, tipo: "flangia" as const, nome: f.nome, config: configurazioneFlangia(cat, f) })),
  ];
}

/** Nome del file dei download: l'id com'è, senza i caratteri non ammessi nei nomi di file. */
export function idFile(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-|-$/g, "");
}
