import { execSync } from "node:child_process";
import type { MetadataRoute } from "next";
import { routing, type Locale, type StaticPathname } from "@/i18n/routing";
import { absoluteUrl, indexedLocales } from "@/lib/seo";
import { LOCALE_META } from "@/i18n/locales";
import { VISIBLE_FAMILIES, familySlug } from "@/data/families";
import { SIZES } from "@/data/waveguides";
import { wrSlug } from "@/lib/wr-page";
import { FLANGE, flangiaUsabile } from "@/data/flange";

type Href = Parameters<typeof absoluteUrl>[0];

/** hreflang delle lingue indicizzate + x-default (italiano), come nei metadati delle pagine. */
function languagesFor(hrefFor: (l: Locale) => Href): Record<string, string> {
  const languages = Object.fromEntries(indexedLocales().map((l) => [LOCALE_META[l].hreflang, absoluteUrl(hrefFor(l), l)]));
  return { ...languages, "x-default": absoluteUrl(hrefFor(routing.defaultLocale), routing.defaultLocale) };
}

const STATIC: { href: StaticPathname; priority: number; changeFrequency: "monthly" | "yearly" }[] = [
  { href: "/", priority: 1, changeFrequency: "monthly" },
  { href: "/prodotti", priority: 0.9, changeFrequency: "monthly" },
  { href: "/configuratore", priority: 0.9, changeFrequency: "monthly" },
  { href: "/flange", priority: 0.7, changeFrequency: "monthly" },
  { href: "/su-misura", priority: 0.9, changeFrequency: "monthly" },
  { href: "/azienda", priority: 0.7, changeFrequency: "yearly" },
  { href: "/contatti", priority: 0.8, changeFrequency: "yearly" },
  { href: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { href: "/termini", priority: 0.2, changeFrequency: "yearly" },
  { href: "/cookie", priority: 0.2, changeFrequency: "yearly" },
];

/**
 * Data dell'ultima modifica ai contenuti (testi, dati, catalogo, pagine) dalla storia di git: prima era l'ora
 * della build, uguale per tutte le pagine e diversa a ogni deploy anche senza cambiamenti. Senza git: ora della build.
 */
function contentDate(): Date {
  try {
    const iso = execSync("git log -1 --format=%cI -- messages src/data src/app catalogo", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    if (iso) return new Date(iso);
  } catch {
    /* niente git (es. copia senza storia): si usa l'ora della build */
  }
  return new Date();
}

/** Tutte le rotte pubbliche in italiano e inglese, con gli alternates hreflang. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = contentDate();
  const entries: MetadataRoute.Sitemap = [];

  for (const page of STATIC) {
    const languages = languagesFor(() => page.href);
    for (const locale of indexedLocales()) {
      entries.push({ url: absoluteUrl(page.href, locale), lastModified, changeFrequency: page.changeFrequency, priority: page.priority, alternates: { languages } });
    }
  }

  for (const family of VISIBLE_FAMILIES) {
    const hrefFor = (l: Locale) => ({ pathname: "/prodotti/[famiglia]" as const, params: { famiglia: familySlug(family, l) } });
    const languages = languagesFor(hrefFor);
    for (const locale of indexedLocales()) {
      entries.push({ url: absoluteUrl(hrefFor(locale), locale), lastModified, changeFrequency: "monthly", priority: 0.8, alternates: { languages } });
    }
  }

  // una pagina per ogni misura WR
  for (const size of SIZES) {
    const href = { pathname: "/prodotti/guida-flessibile/[wr]" as const, params: { wr: wrSlug(size.wr) } };
    const languages = languagesFor(() => href);
    for (const locale of indexedLocales()) {
      entries.push({ url: absoluteUrl(href, locale), lastModified, changeFrequency: "monthly", priority: 0.7, alternates: { languages } });
    }
  }

  // una scheda per ogni flangia (tutte con il 3D generico, senza quote)
  for (const { id } of FLANGE.filter(flangiaUsabile)) {
    const href = { pathname: "/flange/[id]" as const, params: { id } };
    const languages = languagesFor(() => href);
    for (const locale of indexedLocales()) {
      entries.push({ url: absoluteUrl(href, locale), lastModified, changeFrequency: "monthly", priority: 0.6, alternates: { languages } });
    }
  }

  // La tua richiesta e la conferma sono pagine noindex: escluse. Anche /dev/3d (pagina di prova) resta fuori.
  return entries;
}
