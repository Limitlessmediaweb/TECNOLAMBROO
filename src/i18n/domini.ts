import { LOCALES, type Locale } from "./locales";

/**
 * Due domini, un sito (24/12/2026). Ogni lingua vive su UN SOLO dominio:
 *  - tecnolambro.it  → italiano, alla radice
 *  - tecnolambro.com → inglese alla radice, spagnolo, cinese e tedesco in /es, /zh, /de
 * Gli indirizzi sono scritti qui e non in una variabile d'ambiente: canonical, hreflang, sitemap e redirect
 * devono dire tutti la stessa cosa. Modulo leggero: lo usa anche il selettore della lingua nel browser.
 */
export const DOMINI = { it: "https://tecnolambro.it", com: "https://tecnolambro.com" } as const;
export type Sito = keyof typeof DOMINI;
export const SITI = Object.keys(DOMINI) as Sito[];

/** Lingua alla radice di ogni dominio (senza prefisso). */
export const LINGUA_RADICE: Record<Sito, Locale> = { it: "it", com: "en" };
/** x-default di hreflang: chi non parla nessuna delle lingue del sito va sul .com in inglese. */
export const LINGUA_X_DEFAULT: Locale = "en";

export function sitoDi(locale: Locale): Sito {
  return locale === "it" ? "it" : "com";
}

export function lingueDi(sito: Sito): Locale[] {
  return LOCALES.filter((l) => sitoDi(l) === sito);
}

/** Indirizzo del dominio della lingua, senza "/" finale. */
export function originDi(locale: Locale): string {
  return DOMINI[sitoDi(locale)];
}

/** Aggiunge il prefisso di lingua, se la lingua non è quella alla radice del suo dominio. */
export function conPrefisso(path: string, locale: Locale): string {
  if (LINGUA_RADICE[sitoDi(locale)] === locale) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Parametro (e cookie di sessione) che sceglie il dominio da simulare sulle anteprime: ?dominio=it | ?dominio=com */
export const PARAMETRO_ANTEPRIMA = "dominio";
export const COOKIE_ANTEPRIMA = "tl-anteprima-dominio";

export type Casa = { tipo: "vero" | "locale"; sito: Sito; www: boolean } | { tipo: "anteprima" };

/** Che dominio è questo host? it.localhost e com.localhost servono per provare i due siti sul PC. */
export function casaDi(host: string): Casa {
  const nome = host.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const www = nome.startsWith("www.");
  const senza = www ? nome.slice(4) : nome;
  for (const sito of SITI) {
    if (senza === new URL(DOMINI[sito]).host) return { tipo: "vero", sito, www };
    if (nome === `${sito}.localhost`) return { tipo: "locale", sito, www: false };
  }
  return { tipo: "anteprima" };
}

/** Origine a cui mandare chi passa all'altro dominio, restando nell'ambiente in cui si trova (vero, PC o anteprima). */
export function destinazione(casa: Casa, richiesta: { protocol: string; host: string }, sito: Sito, percorso: string, search = ""): URL {
  const porta = richiesta.host.match(/:\d+$/)?.[0] ?? "";
  const url = new URL(casa.tipo === "vero" ? DOMINI[sito] : casa.tipo === "locale" ? `${richiesta.protocol}//${sito}.localhost${porta}` : `${richiesta.protocol}//${richiesta.host}`);
  // percorso assegnato a parte: qualunque cosa contenga, il dominio resta quello scelto qui sopra
  url.pathname = percorso;
  url.search = search;
  if (casa.tipo === "anteprima") url.searchParams.set(PARAMETRO_ANTEPRIMA, sito);
  return url;
}
