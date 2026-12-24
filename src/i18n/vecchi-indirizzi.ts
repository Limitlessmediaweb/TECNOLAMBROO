import { LOCALES, type Locale } from "./locales";
import type { LocalHref } from "./switch-path";
import { FAMILY_SLUGS, slugIn } from "@/data/family-slugs";

/**
 * Pagine tolte o rinominate: dove porta ogni vecchio indirizzo, lingua per lingua. I percorsi sono senza
 * prefisso di lingua; la destinazione è una pagina interna, tradotta da getPathname. Fino al 23/12/2026 erano
 * i redirect di next.config.ts: spostati qui perché col doppio dominio la destinazione finale (dominio
 * compreso) si calcola in una volta sola, con un unico 301 invece di una catena.
 */
type Slugs = { it: string; en: string; es?: string; de?: string };
type Regola = { da: Slugs; a: LocalHref | ((l: Locale) => LocalHref); figli?: boolean };

const famiglia = (key: keyof typeof FAMILY_SLUGS) => (l: Locale): LocalHref => ({ pathname: "/prodotti/[famiglia]", params: { famiglia: slugIn(FAMILY_SLUGS[key], l) } });
const uguale = (s: string): Slugs => ({ it: s, en: s });

const REGOLE: Regola[] = [
  // Versione finale del 27/11/2026
  { da: uguale("/shop"), a: "/configuratore" },
  { da: { it: "/catalogo", en: "/catalogue", es: "/catalogo", de: "/katalog" }, a: "/prodotti", figli: true },
  { da: { it: "/trattamenti", en: "/treatments", es: "/tratamientos", de: "/oberflaechenbehandlungen" }, a: { pathname: "/azienda", hash: "finiture" }, figli: true },
  { da: { it: "/prodotti/tabelle", en: "/products/tables", es: "/productos/tablas", de: "/produkte/tabellen" }, a: { pathname: "/prodotti", hash: "tabelle" } },
  { da: { it: "/qualita", en: "/quality", es: "/calidad", de: "/qualitaet" }, a: { pathname: "/azienda", hash: "qualita" } },
  { da: uguale("/faq"), a: { pathname: "/contatti", hash: "faq" } },
  // Versione 2 del 07/10/2026
  { da: { it: "/prodotti/rigida", en: "/products/rigid" }, a: famiglia("bends") },
  { da: { it: "/prodotti/curve-twist-disassati", en: "/products/bends-twists-offsets" }, a: famiglia("bends") },
  { da: { it: "/prodotti/flessibile", en: "/products/flexible" }, a: famiglia("twistable") },
  { da: { it: "/prodotti/illuminatori", en: "/products/feed-horns" }, a: "/prodotti" },
  { da: { it: "/prodotti/flange-e-kit", en: "/products/flanges-and-kits" }, a: "/prodotti" },
  { da: { it: "/prodotti/su-disegno", en: "/products/custom-built" }, a: "/su-misura" },
  { da: { it: "/shop/ordine", en: "/shop/order" }, a: "/shop/richiesta" },
  { da: { it: "/shop/ordine-inviato", en: "/shop/order-sent" }, a: "/shop/richiesta/inviata" },
  { da: { it: "/shop/richiesta-inviata", en: "/shop/request-sent" }, a: "/shop/richiesta/inviata" },
  // la pagina radioamatori (10 GHz) non c'è più: porta alla WR-90 (8,2–12,5 GHz)
  { da: { it: "/radioamatori", en: "/ham-radio" }, a: { pathname: "/prodotti/guida-flessibile/[wr]", params: { wr: "wr-90" } } },
  // Vecchio sito WordPress su tecnolambro.com (pagine indicizzate al 15/10/2026, molte sono demo del tema)
  { da: uguale("/about"), a: "/azienda" },
  { da: uguale("/about-2"), a: "/azienda" },
  { da: uguale("/contact"), a: "/contatti" },
  { da: uguale("/appointment"), a: "/contatti" },
  { da: uguale("/service"), a: "/prodotti" },
  { da: uguale("/service-type"), a: "/prodotti" },
  { da: uguale("/cart"), a: "/configuratore" },
  { da: uguale("/checkout"), a: "/configuratore" },
  { da: uguale("/my-account"), a: "/configuratore" },
  { da: uguale("/wishlist"), a: "/configuratore" },
  { da: uguale("/blog"), a: "/" },
  { da: uguale("/blog-type"), a: "/" },
  { da: uguale("/pagina-di-esempio"), a: "/" },
  { da: uguale("/feed"), a: "/" },
  { da: uguale("/category"), a: "/", figli: true },
  // Vecchie schede dello shop con i prezzi: ora c'è il configuratore
  ...[
    "flex-twist-wr75-600", "flex-twist-wr90-600", "bend-e-wr90-90", "bend-h-wr90-90", "twist-wr75-90", "straight-wr90-300",
    "flange-adapter-wr90", "install-kit-wr75", "transition-wr90-n", "termination-wr90", "feed-10ghz-qo100", "transition-10ghz-sma",
  ].map((h): Regola => ({ da: uguale(`/shop/${h}`), a: "/configuratore" })),
];

/** Articoli del vecchio blog: /2024/05/12/titolo */
const ARTICOLO = /^\/\d{4}\/\d{2}\/\d{2}(\/|$)/;

const ESATTI = {} as Record<Locale, Map<string, Regola["a"]>>;
const FIGLI = {} as Record<Locale, [string, Regola["a"]][]>;
for (const l of LOCALES) {
  const slug = (r: Regola) => (r.da as Partial<Record<Locale, string>>)[l] ?? r.da.en;
  ESATTI[l] = new Map(REGOLE.map((r) => [slug(r), r.a]));
  FIGLI[l] = REGOLE.filter((r) => r.figli).map((r) => [`${slug(r)}/`, r.a]);
}

/** Pagina che ha preso il posto di un vecchio percorso (senza prefisso di lingua); null se non è un vecchio indirizzo. */
export function nuovaPagina(percorso: string, locale: Locale): LocalHref | null {
  const a = ESATTI[locale].get(percorso) ?? FIGLI[locale].find(([p]) => percorso.startsWith(p))?.[1] ?? (ARTICOLO.test(percorso) ? "/" : undefined);
  if (!a) return null;
  return typeof a === "function" ? a(locale) : a;
}

/** Tutti i vecchi percorsi di una lingua, per la prova degli indirizzi (scripts/prova-domini.mjs). */
export function vecchiPercorsi(locale: Locale): string[] {
  return [...ESATTI[locale].keys(), ...FIGLI[locale].map(([p]) => `${p}esempio`), "/2024/05/12/esempio"];
}
