/**
 * Punto d'ingresso dello script dei PDF (scripts/genera-pdf.mjs lo impacchetta con esbuild):
 * espone l'elenco di pezzi e flange e le due tavole di ognuno, già in PDF.
 */
import { CATALOGO, elenco, idFile, type Voce } from "@/3d/dati";
import { flangeNonDisegnabili } from "@/3d/dati";
import { tavolaInPdf, tavolaInSvg, tavoleInPdf, type OpzioniPdf } from "@/3d/disegno/pdf";
import { ID_ELENCO_FLANGE, tavolaDisegno, tavolaScheda, tavoleElencoFlange, type DatiTavola } from "@/3d/disegno/tavola";

export { idFile };
export type { Voce };

export function voci(): Voce[] {
  return elenco(CATALOGO);
}

const giorno = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

/**
 * Dati stampati sulle tavole. DOPO L'UNIONE CON LA PARTE A: per stampare il codice pezzo vero
 * aggiungere qui  `codice: codicePezzo`  importandolo da "@/lib/configurazione" (DUBBI-A.md, punto 15).
 */
const dati = (d: Date): DatiTavola => ({ data: giorno(d) });

export function pdfDisegno(v: Voce, opz: OpzioniPdf): Promise<Uint8Array> {
  return tavolaInPdf(tavolaDisegno(v.config, CATALOGO, dati(opz.data)), opz);
}

export function pdfScheda(v: Voce, opz: OpzioniPdf): Promise<Uint8Array> {
  return tavolaInPdf(tavolaScheda(v.config, CATALOGO, dati(opz.data)), opz);
}

/** I due PDF d'insieme di tutte le flange (id "flange"), collegati dalla pagina /flange. */
export const ID_ELENCO = ID_ELENCO_FLANGE;
export async function pdfElencoFlange(opz: OpzioniPdf): Promise<{ disegno: Uint8Array; scheda: Uint8Array; pagine: [number, number] }> {
  const t = tavoleElencoFlange(CATALOGO, dati(opz.data));
  return { disegno: await tavoleInPdf(t.disegno, opz), scheda: await tavoleInPdf(t.scheda, opz), pagine: [t.disegno.length, t.scheda.length] };
}

/** Flange dei dati che non si possono disegnare (senza spessore o senza misure): restano senza PDF. */
export function nonDisegnabili(): string[] {
  return flangeNonDisegnabili(CATALOGO).map((f) => f.id);
}

/** Anteprime SVG delle stesse tavole (controlli visivi: npm run genera:pdf -- --svg). */
export function svgDisegno(v: Voce, data: Date): string {
  return tavolaInSvg(tavolaDisegno(v.config, CATALOGO, dati(data)));
}
export function svgScheda(v: Voce, data: Date): string {
  return tavolaInSvg(tavolaScheda(v.config, CATALOGO, dati(data)));
}
