import type { Configurazione } from "@/data/types";

/**
 * Il pezzo di «Dentro la guida» (home): tratto dritto WR-90 in ottone con due flange piane UBR 100.
 * La lunghezza la decide la scena (tre lunghezze d'onda in guida). File a parte, senza three.js, perché lo
 * legge anche il server per scrivere sigle e misure accanto al 3D.
 */
export const CONFIG_GUIDA: Configurazione = {
  prodottoId: "dritto",
  wr: "WR-90",
  parametri: { materiale: "ottone" },
  flangiaA: "UBR-100",
  flangiaB: "UBR-100",
  finitureInterne: [],
  finitureEsterne: [],
};
