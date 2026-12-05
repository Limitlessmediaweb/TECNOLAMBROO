import type { Locale } from "@/i18n/routing";
import type { PartType } from "./configurator/types";
import { PRODOTTI } from "./prodotti";
import { WR } from "./wr";
import { famigliaAttiva } from "./famiglie-attive";
import { FAMILY_SLUGS } from "./family-slugs";

/** Misure della famiglia dai prodotti (src/data/prodotti.ts), nell'ordine della tabella WR. */
function misureFamiglia(key: string): string[] {
  const set = new Set(PRODOTTI.filter((p) => p.famiglia === key).flatMap((p) => p.misureWR));
  return WR.map((w) => w.id).filter((id) => set.has(id));
}

/**
 * Famiglie di prodotto. Una famiglia nuova si aggiunge solo con dati (guida passo passo in
 * docs/aggiungere-prodotti.md): una voce qui, i testi in messages/*.json → products.items.<key>,
 * le foto in public/foto/prodotti/<key>/. Pagina, card, sitemap e richiesta si generano da sole.
 */
export type FamilyKey = "twistable" | "seamless" | "bends" | "twists" | "offsets" | "straight" | "transitions" | "terminations" | "pressurizers" | "spacers" | "pending" | (string & {});

/** Tabella elettrica della famiglia in src/data/waveguides.ts */
export type FamilyTable = "twist" | "seamless";

/** Disegno della card e della pagina (components/domain/PartDrawings.tsx) */
export type DrawingKind = "flexible" | "bend" | "twist" | "offset";

export type Family = {
  key: FamilyKey;
  /** indirizzo della pagina per lingua; le lingue mancanti usano lo slug inglese */
  slug: Partial<Record<Locale, string>> & { it: string; en: string };
  /** tipo di pezzo nel configuratore (null = nessuno) */
  partType: PartType | null;
  /** true = non compare nel sito (segnaposto in attesa dei dati del titolare) */
  hidden: boolean;
  /** tabella elettrica, null = pezzi senza tabella */
  table: FamilyTable | null;
  /** disegno a linee della card; null = card senza disegno (famiglie aggiunte il 02/12/2026) */
  drawing: DrawingKind | null;
  /** misure disponibili */
  sizes: readonly string[];
  /**
   * Modello 3D dimostrativo della pagina famiglia: di solito il tipo del configuratore (partType);
   * "straight" = tratto rigido con flange, per le famiglie senza configuratore; null = nessun 3D.
   * Se omesso vale partType.
   */
  model3d?: PartType | "straight" | null;
};

/** Modello 3D dimostrativo della famiglia (vedi Family.model3d) */
export function familyModel(f: Family): PartType | "straight" | null {
  return f.model3d === undefined ? f.partType : f.model3d;
}

export const FAMILIES: readonly Family[] = [
  { key: "twistable", slug: FAMILY_SLUGS.twistable, partType: "twistable", hidden: false, table: "twist", drawing: "flexible", sizes: misureFamiglia("twistable") },
  { key: "seamless", slug: FAMILY_SLUGS.seamless, partType: "seamless", hidden: false, table: "seamless", drawing: "flexible", sizes: misureFamiglia("seamless") },
  { key: "bends", slug: FAMILY_SLUGS.bends, partType: "bend", hidden: false, table: null, drawing: "bend", sizes: misureFamiglia("bends") },
  { key: "twists", slug: FAMILY_SLUGS.twists, partType: "twist", hidden: false, table: null, drawing: "twist", sizes: misureFamiglia("twists") },
  { key: "offsets", slug: FAMILY_SLUGS.offsets, partType: "offset", hidden: false, table: null, drawing: "offset", sizes: misureFamiglia("offsets") },
  // famiglie accese il 02/12/2026 (src/data/famiglie-attive.ts); misure da src/data/prodotti.ts
  { key: "straight", slug: FAMILY_SLUGS.straight, partType: "straight", hidden: false, table: null, drawing: null, sizes: misureFamiglia("straight") },
  { key: "transitions", slug: FAMILY_SLUGS.transitions, partType: "transition", hidden: false, table: null, drawing: null, sizes: misureFamiglia("transitions") },
  { key: "terminations", slug: FAMILY_SLUGS.terminations, partType: "termination", hidden: false, table: null, drawing: null, sizes: misureFamiglia("terminations") },
  { key: "pressurizers", slug: FAMILY_SLUGS.pressurizers, partType: "pressure", hidden: false, table: null, drawing: null, sizes: misureFamiglia("pressurizers") },
  { key: "spacers", slug: FAMILY_SLUGS.spacers, partType: "spacer", hidden: false, table: null, drawing: null, sizes: misureFamiglia("spacers") },
  // [FAMIGLIA DA DEFINIRE]: il titolare la fornirà (data/pending.ts). Nascosta finché hidden = true.
  { key: "pending", slug: FAMILY_SLUGS.pending, partType: null, hidden: true, table: null, drawing: "bend", sizes: [] },
] as const;

export const VISIBLE_FAMILIES = FAMILIES.filter((f) => !f.hidden && famigliaAttiva(f.key));

export function familyByKey(key: string): Family | undefined {
  return VISIBLE_FAMILIES.find((f) => f.key === key);
}

/** Slug della famiglia nella lingua (ripiego sull'inglese) */
export function familySlug(f: Family, locale: string): string {
  return f.slug[locale as Locale] ?? f.slug.en;
}

export function familyBySlug(slug: string, locale: Locale): Family | undefined {
  return VISIBLE_FAMILIES.find((f) => familySlug(f, locale) === slug);
}

export function familyForType(type: PartType): Family | undefined {
  return VISIBLE_FAMILIES.find((f) => f.partType === type);
}

export function isFamilyKey(value: string): value is FamilyKey {
  return VISIBLE_FAMILIES.some((f) => f.key === value);
}
