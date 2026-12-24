import { routing, type Locale, type StaticPathname } from "./routing";
import { conPrefisso, originDi, sitoDi } from "./domini";
import { FAMILY_SLUGS, slugIn, type FamilySlug } from "@/data/family-slugs";

/**
 * Converte un percorso reale ("/products/seamless-flexible-waveguide") nel percorso equivalente
 * dell'altra lingua ("/prodotti/guida-flessibile-seamless"). Funzione pura, usata dal selettore lingua lato client senza next-intl.
 */
type Templates = Record<string, string | Record<Locale, string>>;

function templateFor(entry: string | Record<Locale, string>, locale: Locale): string {
  return typeof entry === "string" ? entry : entry[locale];
}

const PREFISSO_LINGUA = new RegExp(`^/(${routing.locales.join("|")})(?=/|$)`);

/** Toglie l'eventuale prefisso di lingua ("/en/…" o, dopo una riscrittura del proxy, "/it/…"). */
export function stripLocale(pathname: string): string {
  return pathname.replace(PREFISSO_LINGUA, "") || "/";
}

const ESCAPE = /[.*+?^${}()|\\]/g;

/** Slug della famiglia nella lingua di arrivo; se non è una famiglia conosciuta resta com'è. */
function famigliaIn(valore: string, da: Locale, verso: Locale): string {
  const slug = (Object.values(FAMILY_SLUGS) as FamilySlug[]).find((s) => slugIn(s, da) === valore);
  return slug ? slugIn(slug, verso) : valore;
}

/**
 * Traduce un percorso SENZA prefisso di lingua; null se non è una pagina del sito. Con `interni` riconosce anche i
 * percorsi interni in italiano: è quello che usePathname vede quando la pagina viene pre-generata ("/en/prodotti").
 */
export function traduciPercorso(percorso: string, da: Locale, verso: Locale, interni = false): string | null {
  // Prima i percorsi fissi, poi quelli con parametri
  const voci = Object.entries(routing.pathnames as Templates).sort((a, b) => Number(a[0].includes("[")) - Number(b[0].includes("[")));
  for (const modello of interni ? ["pubblico", "interno"] : ["pubblico"]) {
    for (const [interno, voce] of voci) {
      const sorgente = modello === "interno" ? interno : templateFor(voce, da);
      const pattern = new RegExp(`^${sorgente.replace(ESCAPE, "\\$&").replace(/\[(\w+)\]/g, "(?<$1>[^/]+)")}/?$`);
      const match = percorso.match(pattern);
      if (!match) continue;
      let out = templateFor(voce, verso);
      for (const [key, value] of Object.entries(match.groups ?? {})) out = out.replace(`[${key}]`, () => (key === "famiglia" ? famigliaIn(value, da, verso) : value));
      return out;
    }
  }
  return null;
}

/** Stessa pagina in un'altra lingua: percorso se resta sul dominio, indirizzo completo se la lingua sta sull'altro. */
export function switchLocaleUrl(pathname: string, from: Locale, target: Locale): string {
  const path = conPrefisso(traduciPercorso(stripLocale(pathname), from, target, true) ?? "/", target);
  if (sitoDi(from) === sitoDi(target)) return path;
  return originDi(target) + path;
}

/** Il percorso corrente corrisponde alla voce di menu? (entrambi confrontati senza prefisso di lingua) */
export function isActivePath(pathname: string, href: string): boolean {
  const a = stripLocale(pathname);
  const b = stripLocale(href);
  if (b === "/") return a === "/";
  return a === b || a.startsWith(`${b}/`);
}

/** href nel formato di next-intl: percorso interno (chiave di routing.pathnames) + parametri e query. */
export type LocalHref =
  | StaticPathname
  | { pathname: StaticPathname; query?: Record<string, string>; hash?: string }
  | { pathname: "/prodotti/[famiglia]"; params: { famiglia: string }; query?: Record<string, string>; hash?: string }
  | { pathname: "/prodotti/guida-flessibile/[wr]"; params: { wr: string }; query?: Record<string, string>; hash?: string }
  | { pathname: "/flange/[id]"; params: { id: string }; query?: Record<string, string>; hash?: string };

/**
 * Percorso pubblico localizzato di un href interno ("/prodotti" → "/products").
 * Sostituisce getPathname di next-intl: importare createNavigation sul server porta nel bundle
 * client il Link di next-intl (con use-intl/IntlMessageFormat) anche se non viene usato.
 */
export function getPathname({ href, locale }: { href: LocalHref; locale: Locale }): string {
  const obj = typeof href === "string" ? { pathname: href } : href;
  const entry = (routing.pathnames as Templates)[obj.pathname];
  let path = templateFor(entry, locale);
  if ("params" in obj && obj.params) {
    for (const [key, value] of Object.entries(obj.params)) path = path.replace(`[${key}]`, encodeURIComponent(value));
  }
  path = conPrefisso(path, locale);
  if (obj.query && Object.keys(obj.query).length) path += `?${new URLSearchParams(obj.query)}`;
  if (obj.hash) path += `#${obj.hash}`;
  return path;
}
