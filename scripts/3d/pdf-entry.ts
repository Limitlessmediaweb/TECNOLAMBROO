/**
 * Punto d'ingresso dello script dei PDF (scripts/genera-pdf.mjs lo impacchetta con esbuild).
 * Dal 02/12/2026 (anteprima per papà) i PDF si fanno SOLO per le 37 flange rifatte dai nostri disegni,
 * nel nuovo stile Tecnolambro (src/3d/disegno/flangia-pdf.ts). Prodotti e altre flange: nessun PDF.
 */
import { DISEGNI } from "@/3d/disegni-interni";
import { FLANGE_VERIFICATE, DUBBI_APERTI } from "@/3d/verificati";
import { idFile } from "@/3d/dati";
import { datiFlangia, foglioDisegno, foglioInPdf, foglioInSvg, foglioScheda, type ImmaginiPdf } from "@/3d/disegno/flangia-pdf";

export { idFile, FLANGE_VERIFICATE, DUBBI_APERTI };

export const ids = (): string[] => DISEGNI.map((d) => d.id);

const giorno = (d: Date) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

export function urlPezzo(id: string, nomiEn: Record<string, string>): string {
  return datiFlangia(id, nomiEn).url;
}

export async function pdfFlangia(id: string, opz: { data: Date; img: ImmaginiPdf; qr: boolean[][]; nomiEn: Record<string, string> }) {
  const D = datiFlangia(id, opz.nomiEn);
  const disegno = foglioDisegno(D, giorno(opz.data));
  const scheda = foglioScheda(D, giorno(opz.data), opz.qr);
  return {
    disegno: await foglioInPdf(disegno, opz.img, opz.data, `Disegno tecnico ${D.id}`),
    scheda: await foglioInPdf(scheda, opz.img, opz.data, `Scheda tecnica ${D.id}`),
    svgDisegno: (img: { logo?: string; render?: string }) => foglioInSvg(disegno, img),
    svgScheda: (img: { logo?: string; render?: string }) => foglioInSvg(scheda, img),
  };
}
