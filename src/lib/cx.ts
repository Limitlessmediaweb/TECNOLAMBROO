import { clsx, type ClassValue } from "clsx";

/**
 * Unisce le classi SENZA tailwind-merge (8,6 KB gzip in meno nel JS di ogni pagina).
 * Per i componenti client presenti ovunque (header, selettore lingua, modulo breve): qui le classi non
 * devono entrare in conflitto tra loro. Dove serve risolvere conflitti resta `cn` (src/lib/cn.ts).
 */
export function cx(...inputs: ClassValue[]) {
  return clsx(inputs);
}
