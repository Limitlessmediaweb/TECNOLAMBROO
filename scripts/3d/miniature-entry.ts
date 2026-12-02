/**
 * Pagina minima per lo script delle miniature (scripts/genera-miniature.mjs la impacchetta con
 * esbuild e la apre in Chromium): stesso motore e stessi modelli del visore del sito.
 */
import { elenco, idFile } from "@/3d/dati";
import { prendiMotore } from "@/3d/motore";

declare global {
  interface Window {
    __voci: { id: string; file: string; nome: string }[];
    __scatta: (id: string, larghezza: number, altezza: number) => Promise<string>;
  }
}

const voci = elenco();
window.__voci = voci.map((v) => ({ id: v.id, file: idFile(v.id), nome: v.nome }));
window.__scatta = (id, larghezza, altezza) => {
  const v = voci.find((x) => x.id === id);
  if (!v) throw new Error(`voce sconosciuta: ${id}`);
  return prendiMotore().scatta(v.config, { larghezza, altezza, vista: "iso", quote: false, trasparente: true });
};
