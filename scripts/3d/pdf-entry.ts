/**
 * Punto d'ingresso dello script dei PDF (scripts/genera-pdf.mjs lo impacchetta con esbuild):
 * espone l'elenco di pezzi e flange e le due tavole di ognuno, già in PDF.
 */
import { CATALOGO, elenco, idFile, type Voce } from "@/3d/dati";
import { tavolaInPdf, tavolaInSvg, type OpzioniPdf } from "@/3d/disegno/pdf";
import { tavolaDisegno, tavolaScheda } from "@/3d/disegno/tavola";

export { idFile };
export type { Voce };

export function voci(): Voce[] {
  return elenco(CATALOGO);
}

const giorno = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

export function pdfDisegno(v: Voce, opz: OpzioniPdf): Promise<Uint8Array> {
  return tavolaInPdf(tavolaDisegno(v.config, CATALOGO, { data: giorno(opz.data) }), opz);
}

export function pdfScheda(v: Voce, opz: OpzioniPdf): Promise<Uint8Array> {
  return tavolaInPdf(tavolaScheda(v.config, CATALOGO, { data: giorno(opz.data) }), opz);
}

/** Anteprime SVG delle stesse tavole (controlli visivi: npm run genera:pdf -- --svg). */
export function svgDisegno(v: Voce, data: Date): string {
  return tavolaInSvg(tavolaDisegno(v.config, CATALOGO, { data: giorno(data) }));
}
export function svgScheda(v: Voce, data: Date): string {
  return tavolaInSvg(tavolaScheda(v.config, CATALOGO, { data: giorno(data) }));
}
