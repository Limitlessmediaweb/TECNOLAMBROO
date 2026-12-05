/**
 * Indirizzi dei file generati dagli script (npm run genera:pdf, npm run genera:miniature).
 * `id` è l'id del prodotto o della flangia (anche con il prefisso "flangia:").
 */
import { PREFISSO_FLANGIA } from "./tipi";

/** Nome del file dei download: l'id com'è, senza i caratteri non ammessi nei nomi di file. */
export function idFile(id: string): string {
  return id.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-|-$/g, "");
}

const pulito = (id: string) => idFile(id.startsWith(PREFISSO_FLANGIA) ? id.slice(PREFISSO_FLANGIA.length) : id);

/** Miniatura WebP da usare nelle griglie al posto del 3D live. */
export const urlMiniatura = (id: string) => `/download/miniature/${pulito(id)}.webp`;
/** Disegno quotato PDF. */
export const urlDisegno = (id: string) => `/download/disegno/${pulito(id)}.pdf`;
/** Scheda tecnica PDF. */
export const urlScheda = (id: string) => `/download/scheda/${pulito(id)}.pdf`;
