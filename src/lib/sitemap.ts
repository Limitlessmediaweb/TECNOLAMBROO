import { execSync } from "node:child_process";
import { routing, type StaticPathname } from "@/i18n/routing";
import { lingueDi, type Sito } from "@/i18n/domini";
import { absoluteUrl, hrefFor, indexedLocales, languagesFor, type LocalizedHref } from "@/lib/seo";
import { VISIBLE_FAMILIES, familySlug } from "@/data/families";
import { SIZES } from "@/data/waveguides";
import { wrSlug } from "@/lib/wr-page";
import { FLANGE, flangiaUsabile } from "@/data/flange";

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

type Voce = { href: LocalizedHref; changeFrequency: "monthly" | "yearly"; priority: number };

/** Tutte le pagine pubbliche. La tua richiesta, la conferma (noindex) e /dev/3d (prova) restano fuori. */
function pagine(): Voce[] {
  return [
    ...STATIC,
    ...VISIBLE_FAMILIES.map((family): Voce => ({
      href: Object.fromEntries(routing.locales.map((l) => [l, { pathname: "/prodotti/[famiglia]", params: { famiglia: familySlug(family, l) } }])) as LocalizedHref,
      changeFrequency: "monthly",
      priority: 0.8,
    })),
    // una pagina per ogni misura WR
    ...SIZES.map((size): Voce => ({ href: { pathname: "/prodotti/guida-flessibile/[wr]", params: { wr: wrSlug(size.wr) } }, changeFrequency: "monthly", priority: 0.7 })),
    // una scheda per ogni flangia (tutte con il 3D generico, senza quote)
    ...FLANGE.filter(flangiaUsabile).map(({ id }): Voce => ({ href: { pathname: "/flange/[id]", params: { id } }, changeFrequency: "monthly", priority: 0.6 })),
  ];
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Sitemap di un dominio: solo le lingue di quel dominio, ma con gli hreflang di tutte (gli stessi delle pagine),
 * così le due sitemap si citano a vicenda.
 */
export function sitemapXml(sito: Sito): string {
  const lastmod = contentDate().toISOString();
  const lingue = indexedLocales().filter((l) => lingueDi(sito).includes(l));
  const url = pagine().flatMap(({ href, changeFrequency, priority }) => {
    const alternates = Object.entries(languagesFor(href))
      .map(([lang, u]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${xml(u)}"/>`)
      .join("\n");
    return lingue.map((l) => `<url>\n<loc>${xml(absoluteUrl(hrefFor(href, l), l))}</loc>\n${alternates}\n<lastmod>${lastmod}</lastmod>\n<changefreq>${changeFrequency}</changefreq>\n<priority>${priority}</priority>\n</url>`);
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${url.join("\n")}\n</urlset>\n`;
}
