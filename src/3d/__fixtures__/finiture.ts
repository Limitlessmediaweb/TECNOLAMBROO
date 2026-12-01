/**
 * DATI DI PROVA (parte B). Finiture con la zona a cui si applicano.
 * I dati veri arrivano da src/data/finiture.ts (parte A).
 * Regola: la verniciatura esiste solo con zona "esterno"; all'interno solo trattamenti.
 */
import type { OpzioneFinitura } from "@/data/types";

const PROVA = "dato di prova (parte B)";

export const FINITURE: OpzioneFinitura[] = [
  { id: "argentatura", nome: "Argentatura", zona: "interno", tipo: "trattamento", colore: "#e8eaec", fonte: PROVA },
  { id: "surtec-650", nome: "Surtec 650", zona: "interno", tipo: "trattamento", colore: "#cfd2c4", fonte: PROVA },
  { id: "brillantatura", nome: "Brillantatura", zona: "esterno", tipo: "trattamento", fonte: PROVA },
  { id: "stagnatura", nome: "Stagnatura", zona: "esterno", tipo: "trattamento", colore: "#d5d8da", fonte: PROVA },
  { id: "vernice-grigio", nome: "Verniciatura grigio RAL 7035", zona: "esterno", tipo: "verniciatura", colore: "#cbd0cc", fonte: PROVA },
  { id: "vernice-blu", nome: "Verniciatura blu RAL 5015", zona: "esterno", tipo: "verniciatura", colore: "#007cb0", fonte: PROVA },
  { id: "vernice-nero", nome: "Verniciatura nero RAL 9005", zona: "esterno", tipo: "verniciatura", colore: "#0e0e10", fonte: PROVA },
  { id: "guaina-neoprene", nome: "Guaina in neoprene", zona: "esterno", tipo: "rivestimento", colore: "#1b1d21", fonte: PROVA },
];
