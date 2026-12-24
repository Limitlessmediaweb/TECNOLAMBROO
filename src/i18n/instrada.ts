import { LOCALES, type Locale } from "./locales";
import { LINGUA_RADICE, conPrefisso, sitoDi, type Sito } from "./domini";
import { getPathname, stripLocale, traduciPercorso } from "./switch-path";
import { nuovaPagina } from "./vecchi-indirizzi";

/** Indirizzo definitivo di una pagina: dominio + percorso (ed eventuale ancora). */
export type Meta = { sito: Sito; percorso: string; hash: string };

/** Il percorso (senza prefisso) è una pagina o un vecchio indirizzo della lingua? Dove sta oggi, nella lingua `verso`? */
function cerca(percorso: string, da: Locale, verso: Locale): Omit<Meta, "sito"> | null {
  const nuova = nuovaPagina(percorso, da);
  if (nuova) {
    const [p, h] = getPathname({ href: nuova, locale: verso }).split("#");
    return { percorso: p, hash: h ? `#${h}` : "" };
  }
  if (percorso === "/opengraph-image") return { percorso: conPrefisso(percorso, verso), hash: "" };
  const tradotto = traduciPercorso(percorso, da, verso);
  return tradotto === null ? null : { percorso: conPrefisso(tradotto, verso), hash: "" };
}

/**
 * Indirizzo definitivo di un percorso chiesto su uno dei due domini. Se coincide con quello chiesto la pagina si
 * mostra, altrimenti si risponde 301: un solo salto, qualunque sia il vecchio indirizzo.
 *  - con prefisso (/it, /en, /es…) decide il prefisso;
 *  - senza prefisso vale prima la lingua del dominio, poi le altre: /prodotti sul .com è italiano → tecnolambro.it.
 * I percorsi sconosciuti restano dove sono, senza prefissi superflui, e finiscono nella 404 del dominio giusto.
 */
export function instrada(sito: Sito, pathname: string): Meta {
  // le barre doppie si riducono a una: /en//altrosito.com non deve diventare //altrosito.com, cioè un altro sito
  const pulito = pathname.replace(/[/\\]+/g, "/").replace(/\/$/, "") || "/";
  const prefisso = LOCALES.find((l) => pulito === `/${l}` || pulito.startsWith(`/${l}/`));
  if (prefisso) {
    const nudo = stripLocale(pulito);
    for (const da of [prefisso, ...LOCALES.filter((l) => l !== prefisso)]) {
      const esito = cerca(nudo, da, prefisso);
      if (esito) return { sito: sitoDi(prefisso), ...esito };
    }
    return { sito: sitoDi(prefisso), percorso: conPrefisso(nudo, prefisso), hash: "" };
  }
  const radice = LINGUA_RADICE[sito];
  // il cinese usa gli stessi indirizzi dell'inglese: senza prefisso non si distingue
  for (const l of [radice, ...LOCALES.filter((x) => x !== radice && x !== "zh")]) {
    const esito = cerca(pulito, l, l);
    if (esito) return { sito: sitoDi(l), ...esito };
  }
  return { sito, percorso: pulito, hash: "" };
}

