import type { PartType } from "@/data/configurator/types";

/**
 * Famiglia del catalogo → pezzo del motore 3D (src/data/prodotti.ts) che la rappresenta nelle card
 * (home e /prodotti): è il pezzo della fotografia e del 3D che si apre al passaggio del mouse.
 */
export const PEZZO_3D: Partial<Record<PartType, string>> = {
  straight: "dritto",
  twistable: "twistabile",
  seamless: "seamless",
  bend: "curva-e",
  twist: "twist",
  offset: "disassato",
  transition: "transizione-112-90",
  termination: "terminazione",
  pressure: "pressurizzatore",
  spacer: "spessore",
};

/**
 * Finiture con cui il pezzo compare nelle card e nelle fotografie da catalogo (scripts/foto-prodotti):
 * metallo di base per tutti, tranne la flessibile twistabile che nei dati è «sempre argentata»
 * (src/data/finiture.ts). Foto e 3D della card devono mostrare lo stesso pezzo.
 */
export const FINITURE_CARD: Record<string, { finitureInterne: string[]; finitureEsterne: string[] }> = {
  twistabile: { finitureInterne: ["interno-argentatura"], finitureEsterne: ["esterno-argentatura"] },
};
