import type { Locale } from "@/i18n/locales";

/**
 * Indirizzi delle famiglie per lingua (le lingue mancanti usano lo slug inglese).
 * Modulo leggero, senza catalogo: lo usa anche il selettore lingua lato client (src/i18n/switch-path.ts),
 * così il JS di ogni pagina non si porta dietro prodotti e flange.
 */
export type FamilySlug = Partial<Record<Locale, string>> & { it: string; en: string };

export const FAMILY_SLUGS = {
  twistable: { it: "guida-flessibile-twistabile", en: "twistable-flexible-waveguide", es: "guia-de-ondas-flexible-torsionable", de: "flexibler-verdrehbarer-hohlleiter" },
  seamless: { it: "guida-flessibile-seamless", en: "seamless-flexible-waveguide", es: "guia-de-ondas-flexible-sin-costura", de: "nahtloser-flexibler-hohlleiter" },
  bends: { it: "curve", en: "bends", es: "codos", de: "boegen" },
  twists: { it: "twist", en: "twists", es: "torsiones", de: "twists" },
  offsets: { it: "disassati", en: "offsets", es: "desplazamientos", de: "versatz" },
  straight: { it: "guida-rigida", en: "rigid-waveguide", es: "guia-de-ondas-rigida", de: "starrer-hohlleiter" },
  transitions: { it: "transizioni", en: "transitions", es: "transiciones", de: "uebergaenge" },
  terminations: { it: "terminazioni", en: "terminations", es: "terminaciones", de: "abschluesse" },
  pressurizers: { it: "pressurizzatori", en: "pressurizers", es: "presurizadores", de: "druckstuecke" },
  spacers: { it: "spessori", en: "spacers", es: "espaciadores", de: "distanzstuecke" },
  pending: { it: "famiglia-da-definire", en: "family-to-be-defined" },
} as const satisfies Record<string, FamilySlug>;

/** Slug nella lingua (ripiego sull'inglese) */
export function slugIn(slug: FamilySlug, locale: string): string {
  return (slug as Partial<Record<string, string>>)[locale] ?? slug.en;
}
