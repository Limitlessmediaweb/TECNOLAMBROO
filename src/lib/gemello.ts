import { casaDi } from "@/i18n/domini";

/** Si arriva dall'altro dominio del sito? (il browser passa solo l'origine) */
export function arrivaDalGemello(): boolean {
  try {
    const da = casaDi(new URL(document.referrer).host);
    const qui = casaDi(window.location.host);
    return da.tipo !== "anteprima" && qui.tipo === da.tipo && da.sito !== qui.sito;
  } catch {
    return false;
  }
}
