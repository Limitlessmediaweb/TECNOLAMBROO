/**
 * Punto d'ingresso dell'esportazione per le foto prodotto (scripts/foto-prodotti/esporta.mjs lo
 * impacchetta con esbuild). Stessi modelli del visore 3D del sito (src/3d/modello.ts): qui la geometria
 * non viene toccata, si scrive soltanto in formato OBJ.
 */
import type { Configurazione } from "@/data/types";
import { CATALOGO, elenco, idFile, prodottoDi } from "@/3d/dati";
import { aspettoZone } from "@/3d/materiali";
import { costruisciModello, liberaModello } from "@/3d/modello";

const ZONE = ["interno", "esterno", "faccia", "gomma"] as const;

export type VoceFoto = {
  id: string;
  file: string;
  tipo: "prodotto" | "flangia";
  nome: string;
  famiglia: string;
  wr: string;
  /** colore, metallicità e ruvidità di ogni zona: gli stessi del 3D del sito (src/3d/materiali.ts) */
  zone: Record<(typeof ZONE)[number], { colore: string; metallo: number; ruvido: number }>;
  triangoli: number;
  avvisi: string[];
};

/**
 * Configurazione fotografata: quella di partenza del sito (metallo di base, nessuna finitura).
 * Unica eccezione la flessibile twistabile, che nei dati è «sempre argentata» (src/data/finiture.ts).
 */
function configFoto(id: string, base: Configurazione): Configurazione {
  if (id === "twistabile") return { ...base, finitureInterne: ["interno-argentatura"], finitureEsterne: ["esterno-argentatura"] };
  return base;
}

export function voci(): { id: string; file: string; tipo: "prodotto" | "flangia"; nome: string }[] {
  return elenco().map((v) => ({ id: v.id, file: idFile(v.id), tipo: v.tipo, nome: v.nome }));
}

const n = (x: number) => (Math.abs(x) < 5e-5 ? "0" : x.toFixed(4));

/** OBJ (millimetri, Y in alto come nel visore) e scheda della voce. */
export function esporta(id: string): { obj: string; voce: VoceFoto } {
  const v = elenco().find((x) => x.id === id);
  if (!v) throw new Error(`voce sconosciuta: ${id}`);
  const config = configFoto(id, v.config);
  const m = costruisciModello(config, CATALOGO);
  const aspetto = aspettoZone(config, CATALOGO);
  const righe: string[] = [`# Tecnolambro – ${v.nome} (${id}) – unità: mm – generato da scripts/foto-prodotti/esporta.mjs`, "mtllib zone.mtl"];
  let base = 0;
  for (const parte of m.parti) {
    const g = parte.geometria;
    const pos = g.getAttribute("position");
    const nor = g.getAttribute("normal");
    righe.push(`o ${parte.ruolo}__${parte.nome.replace(/[^A-Za-z0-9]+/g, "_")}`);
    for (let i = 0; i < pos.count; i++) righe.push(`v ${n(pos.getX(i))} ${n(pos.getY(i))} ${n(pos.getZ(i))}`);
    for (let i = 0; i < nor.count; i++) righe.push(`vn ${n(nor.getX(i))} ${n(nor.getY(i))} ${n(nor.getZ(i))}`);
    for (const gr of g.groups) {
      righe.push(`usemtl ${ZONE[gr.materialIndex ?? 0]}`);
      for (let i = gr.start; i < gr.start + gr.count; i += 3) {
        const a = base + i + 1;
        righe.push(`f ${a}//${a} ${a + 1}//${a + 1} ${a + 2}//${a + 2}`);
      }
    }
    base += pos.count;
  }
  const prodotto = prodottoDi(CATALOGO, id);
  const voce: VoceFoto = {
    id,
    file: idFile(id),
    tipo: v.tipo,
    nome: v.nome,
    famiglia: prodotto?.famiglia ?? "flange",
    wr: m.wr,
    zone: { interno: aspetto.interno, esterno: aspetto.esterno, faccia: aspetto.faccia, gomma: aspetto.gomma },
    triangoli: m.triangoli,
    avvisi: [...m.avvisi, ...aspetto.avvisi],
  };
  liberaModello(m);
  return { obj: righe.join("\n") + "\n", voce };
}
