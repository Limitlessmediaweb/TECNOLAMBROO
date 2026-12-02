/**
 * Materiali a zone. Ogni mesh ha quattro materiali nell'ordine dei gruppi della geometria:
 * 0 interno · 1 esterno · 2 faccia frontale della flangia · 3 gomma (guaine e rivestimenti).
 *
 * REGOLE (contratto comune):
 *  - finitureEsterne colora SOLO l'esterno;
 *  - la faccia frontale di accoppiamento resta SEMPRE metallo lavorato;
 *  - l'interno mostra il trattamento interno (es. argentatura); una verniciatura chiesta all'interno
 *    viene ignorata e segnalata negli avvisi: la vernice non va MAI all'interno.
 */
import * as THREE from "three";
import type { Configurazione, OpzioneFinitura } from "@/data/types";
import { finituraDi, prodottoDi } from "./dati";
import type { Catalogo } from "./tipi";

/** Aspetto del metallo di base (colore fisico del metallo, non una misura). */
const METALLI: Record<string, { colore: string; ruvido: number }> = {
  ottone: { colore: "#cfa85a", ruvido: 0.34 },
  rame: { colore: "#c98560", ruvido: 0.34 },
  alluminio: { colore: "#b4bac0", ruvido: 0.42 },
};

/** «Nessun trattamento», «Nessuna verniciatura», «Nessun rivestimento»: scelte che non cambiano nulla. */
export function finituraNulla(f: Pick<OpzioneFinitura, "id" | "nome">): boolean {
  return /nessun|^none$|senza/i.test(f.nome) || /nessun|-none$|^none$/i.test(f.id);
}

/** Colore dei trattamenti galvanici quando il dato non lo indica (colore fisico del riporto). */
function coloreTrattamento(f: OpzioneFinitura): { colore: string; ruvido: number } | null {
  const t = `${f.id} ${f.nome}`.toLowerCase();
  if (f.colore) return { colore: f.colore, ruvido: 0.26 };
  if (/argent|silver/.test(t)) return { colore: "#e8eaec", ruvido: 0.24 };
  if (/nichel|nickel/.test(t)) return { colore: "#cdc8b9", ruvido: 0.26 };
  if (/stagn|tin/.test(t)) return { colore: "#d5d8da", ruvido: 0.34 };
  if (/surtec|passiv|cromat/.test(t)) return { colore: "#cfd2c0", ruvido: 0.38 };
  if (/dorat|gold/.test(t)) return { colore: "#e2c27a", ruvido: 0.22 };
  return null;
}

export interface Aspetto {
  colore: string;
  metallo: number;
  ruvido: number;
}
export interface AspettoZone {
  interno: Aspetto;
  esterno: Aspetto;
  faccia: Aspetto;
  gomma: Aspetto;
  avvisi: string[];
}

/** Aspetto delle quattro zone per una configurazione: usato dal visore e (per i colori) dalle schede PDF. */
export function aspettoZone(config: Configurazione, cat: Catalogo): AspettoZone {
  const prodotto = prodottoDi(cat, config.prodottoId);
  // senza indicazione il metallo di base è l'ottone (le guide sono in ottone/rame o alluminio)
  const nomeMetallo = String(config.parametri.materiale ?? prodotto?.parametri.materiale ?? "ottone").toLowerCase();
  const base = METALLI[nomeMetallo] ?? (/allum|^al/.test(nomeMetallo) ? METALLI.alluminio : /rame|^cu/.test(nomeMetallo) ? METALLI.rame : METALLI.ottone);
  const avvisi: string[] = [];
  const faccia: Aspetto = { colore: base.colore, metallo: 1, ruvido: Math.max(0.22, base.ruvido - 0.1) };
  let esterno: Aspetto = { colore: base.colore, metallo: 1, ruvido: base.ruvido + 0.08 };
  let interno: Aspetto = { colore: base.colore, metallo: 1, ruvido: base.ruvido + 0.04 };
  let gomma: Aspetto = { colore: "#1b1d21", metallo: 0, ruvido: 0.7 };

  const trova = (id: string, lista: string): OpzioneFinitura | undefined => {
    const f = finituraDi(cat, id);
    if (!f) avvisi.push(`finitura «${id}» (${lista}) non trovata: ignorata`);
    return f;
  };

  for (const id of config.finitureEsterne) {
    const f = trova(id, "esterne");
    if (!f || finituraNulla(f)) continue;
    if (f.zona !== "esterno") {
      avvisi.push(`«${f.nome}» è una finitura interna: ignorata sull'esterno`);
      continue;
    }
    if (f.tipo === "verniciatura") esterno = { colore: f.colore ?? "#cbd0cc", metallo: 0, ruvido: 0.5 };
    else if (f.tipo === "rivestimento") gomma = { colore: f.colore ?? gomma.colore, metallo: 0, ruvido: 0.7 };
    else {
      const t = coloreTrattamento(f);
      // trattamento senza colore proprio (es. brillantatura): stesso metallo, più lucido
      esterno = t ? { colore: t.colore, metallo: 1, ruvido: t.ruvido + 0.06 } : { colore: base.colore, metallo: 1, ruvido: 0.16 };
    }
  }
  for (const id of config.finitureInterne) {
    const f = trova(id, "interne");
    if (!f || finituraNulla(f)) continue;
    if (f.tipo === "verniciatura" || f.tipo === "rivestimento") {
      avvisi.push(`«${f.nome}»: la verniciatura non va mai all'interno, ignorata`);
      continue;
    }
    if (f.zona !== "interno") {
      avvisi.push(`«${f.nome}» è una finitura esterna: ignorata all'interno`);
      continue;
    }
    const t = coloreTrattamento(f);
    interno = { colore: t?.colore ?? base.colore, metallo: 1, ruvido: t?.ruvido ?? 0.24 };
  }
  return { interno, esterno, faccia, gomma, avvisi };
}

/** I quattro materiali three.js, nell'ordine dei gruppi. Vanno liberati con dispose() a ogni cambio. */
export function creaMateriali(aspetto: AspettoZone): THREE.MeshStandardMaterial[] {
  return [aspetto.interno, aspetto.esterno, aspetto.faccia, aspetto.gomma].map(
    // polygonOffset: gli spigoli disegnati sopra la superficie non sfarfallano
    (a, i) => new THREE.MeshStandardMaterial({ color: new THREE.Color(a.colore), metalness: a.metallo, roughness: a.ruvido, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, name: ["interno", "esterno", "faccia", "gomma"][i] }),
  );
}
