import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALES, ROUTE_SLUGS, type Locale } from "./locales";
import { LINGUA_RADICE, lingueDi, type Sito } from "./domini";

export { LOCALES as locales, isLocale } from "./locales";
export type { Locale } from "./locales";

/** Indirizzi tradotti per tutte le lingue (le lingue senza traduzione usano l'indirizzo inglese). */
function localizedPathnames() {
  const out: Record<string, Record<Locale, string>> = {};
  for (const [internal, slugs] of Object.entries(ROUTE_SLUGS)) {
    out[internal] = Object.fromEntries(LOCALES.map((l) => [l, slugs[l] ?? slugs.en])) as Record<Locale, string>;
  }
  return out as Record<keyof typeof ROUTE_SLUGS, Record<Locale, string>>;
}

export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  // Prefissi e domini: src/i18n/domini.ts (italiano alla radice del .it, inglese alla radice del .com). Nessun redirect automatico
  // in base al browser: gli URL restano stabili per SEO e per chi condivide un link (la lingua del
  // browser si propone con un banner, vedi components/ui/LanguageBanner.tsx).
  localePrefix: "as-needed",
  localeDetection: false,
  // Senza rilevamento il cookie NEXT_LOCALE non serve: spento, così il sito resta senza cookie (cookie policy).
  localeCookie: false,
  // Gli hreflang li generiamo noi (metadata + sitemap) con src/i18n/domini.ts, non con l'host della richiesta.
  alternateLinks: false,
  pathnames: localizedPathnames() as {
    "/": Record<Locale, string>;
    "/prodotti": Record<Locale, string>;
    "/prodotti/[famiglia]": Record<Locale, string>;
    "/prodotti/guida-flessibile/[wr]": Record<Locale, string>;
    "/su-misura": Record<Locale, string>;
    "/azienda": Record<Locale, string>;
    "/contatti": Record<Locale, string>;
    "/privacy": Record<Locale, string>;
    "/termini": Record<Locale, string>;
    "/cookie": Record<Locale, string>;
    "/flange": Record<Locale, string>;
    "/flange/[id]": Record<Locale, string>;
    "/configuratore": Record<Locale, string>;
    "/shop/richiesta": Record<Locale, string>;
    "/shop/richiesta/inviata": Record<Locale, string>;
  },
});

/** Regole di next-intl per un solo dominio: solo le sue lingue, la prima alla radice (usate da src/proxy.ts). */
export function routingDi(sito: Sito) {
  const lingue = lingueDi(sito);
  const pathnames = Object.fromEntries(
    Object.entries(ROUTE_SLUGS).map(([interno, slugs]) => [interno, Object.fromEntries(lingue.map((l) => [l, slugs[l] ?? slugs.en])) as Record<Locale, string>]),
  );
  return defineRouting({ locales: lingue, defaultLocale: LINGUA_RADICE[sito], localePrefix: "as-needed", localeDetection: false, localeCookie: false, alternateLinks: false, pathnames });
}

export type AppPathname = keyof typeof routing.pathnames;

/** Rotte senza parametri, usabili come stringa nei link. */
export type StaticPathname = Exclude<AppPathname, "/prodotti/[famiglia]" | "/prodotti/guida-flessibile/[wr]" | "/flange/[id]">;
