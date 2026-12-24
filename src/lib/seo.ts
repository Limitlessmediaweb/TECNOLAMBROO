import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPathname } from "@/i18n/switch-path";
import { routing, type Locale, type AppPathname } from "@/i18n/routing";
import { LOCALE_META, codiceAlternate, isReviewLocale, pick } from "@/i18n/locales";
import { DOMINI, LINGUA_X_DEFAULT, conPrefisso, lingueDi, originDi, sitoDi } from "@/i18n/domini";
import { COMPANY } from "@/data/site";
import { CERTIFICATIONS, CERT_BODY } from "@/data/certifications";

type Href = Parameters<typeof getPathname>[0]["href"];

/** URL assoluto di una rotta nella lingua indicata, sul dominio di quella lingua (src/i18n/domini.ts). */
export function absoluteUrl(href: Href, locale: Locale): string {
  const path = getPathname({ href, locale });
  return `${originDi(locale)}${path === "/" ? "" : path}`;
}

/** Varianti dello stesso href per lingua: utile quando lo slug cambia (famiglie). */
export type LocalizedHref = Href | (Partial<Record<Locale, Href>> & { it: Href; en: Href });

export function hrefFor(href: LocalizedHref, locale: Locale): Href {
  if (typeof href === "object" && href !== null && "it" in href && "en" in href) {
    const byLocale = href as Partial<Record<Locale, Href>> & { en: Href };
    return byLocale[locale] ?? byLocale.en;
  }
  return href as Href;
}

/** Lingue pubblicate per i motori di ricerca (le lingue in revisione restano fuori finché sono noindex). */
export function indexedLocales(): Locale[] {
  return routing.locales.filter((l) => !isReviewLocale(l));
}

/** hreflang di una pagina: tutte le lingue indicizzate, ognuna sul suo dominio, più x-default (inglese, .com). */
export function languagesFor(href: LocalizedHref): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const l of indexedLocales()) languages[codiceAlternate(l)] = absoluteUrl(hrefFor(href, l), l);
  languages["x-default"] = absoluteUrl(hrefFor(href, LINGUA_X_DEFAULT), LINGUA_X_DEFAULT);
  return languages;
}

export function alternatesFor(href: LocalizedHref, locale: Locale): Metadata["alternates"] {
  return { canonical: absoluteUrl(hrefFor(href, locale), locale), languages: languagesFor(href) };
}

export function buildMetadata({
  locale,
  href,
  title,
  description,
}: {
  locale: Locale;
  href: LocalizedHref;
  title: string;
  description: string;
}): Metadata {
  // percorso con una «lingua» non valida (es. /file-inesistente.png): 404 prima di leggere i dati della lingua
  if (!LOCALE_META[locale]) notFound();
  const url = absoluteUrl(hrefFor(href, locale), locale);
  const ogImage = `${originDi(locale)}${conPrefisso("/opengraph-image", locale)}`;
  return {
    title: { absolute: title },
    description,
    alternates: alternatesFor(href, locale),
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: COMPANY.brandFull,
      locale: LOCALE_META[locale].og,
      alternateLocale: indexedLocales()
        .filter((l) => l !== locale)
        .map((l) => LOCALE_META[l].og),
      images: [{ url: ogImage, width: 1200, height: 630, alt: COMPANY.brandFull }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

/** Parola in minuscolo dentro una frase («piana», «plain»), tranne in tedesco dove i nomi restano maiuscoli («Mit Nut»). */
export function minuscolo(parola: string, locale: string): string {
  return locale === "de" ? parola : parola.toLocaleLowerCase(locale);
}

/* ------------------------------------------------------------------ JSON-LD */

/** @id dell'azienda sul dominio della lingua: lo stesso che citano le schede prodotto (manufacturer). */
export function organizationId(locale: Locale): string {
  return `${originDi(locale)}/#organization`;
}

export function organizationJsonLd(locale: Locale) {
  const sito = sitoDi(locale);
  const base = DOMINI[sito];
  const gemello = DOMINI[sito === "it" ? "com" : "it"];
  const orgId = organizationId(locale);
  const op = COMPANY.operationalAddress;
  const lg = COMPANY.legalAddress;
  const description = pick(
    {
      it: `Progettiamo, costruiamo e collaudiamo guida d’onda flessibile twistabile e seamless, curve, twist e disassati dal ${COMPANY.founded}.`,
      en: `We design, build and test twistable and seamless flexible waveguide, bends, twists and offsets since ${COMPANY.founded}.`,
      es: `Diseñamos, fabricamos y probamos guía de ondas flexible torsionable y sin costura, codos, torsiones y desplazamientos desde ${COMPANY.founded}.`,
      zh: `自${COMPANY.founded}年起，我们设计、制造并检测可扭转软波导、无缝软波导、弯波导、扭波导和偏移波导。`,
      de: `Wir entwickeln, fertigen und prüfen seit ${COMPANY.founded} flexible verdrehbare und nahtlose Hohlleiter, Bögen, Twists und Versätze.`,
    },
    locale,
  );

  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": orgId,
      name: COMPANY.brandFull,
      legalName: COMPANY.legalName,
      alternateName: COMPANY.legalNameShort,
      url: base,
      sameAs: [gemello],
      logo: `${base}/brand/tecnolambro-wordmark.png`,
      foundingDate: String(COMPANY.founded),
      vatID: COMPANY.vatFull,
      taxID: COMPANY.vat,
      identifier: { "@type": "PropertyValue", propertyID: "REA", value: COMPANY.rea },
      email: COMPANY.email,
      telephone: COMPANY.phone,
      description,
      address: {
        "@type": "PostalAddress",
        streetAddress: lg.street,
        postalCode: lg.postalCode,
        addressLocality: lg.city,
        addressRegion: lg.province,
        addressCountry: lg.country,
      },
      hasCredential: CERTIFICATIONS.map((c) => ({
        "@type": "EducationalOccupationalCredential",
        name: `${c.standard} – ${c.system.en}`,
        credentialCategory: "certification",
        identifier: c.number,
        dateCreated: c.firstIssue,
        validUntil: c.expiry,
        recognizedBy: { "@type": "Organization", name: CERT_BODY.name },
      })),
      contactPoint: COMPANY.phones.map(({ number: telephone }) => ({
        "@type": "ContactPoint",
        contactType: "sales",
        email: COMPANY.email,
        telephone,
        availableLanguage: ["Italian", "English"],
        areaServed: "Worldwide",
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${base}/#miradolo`,
      name: `${COMPANY.brandFull} · Miradolo Terme`,
      parentOrganization: { "@id": orgId },
      url: base,
      sameAs: [gemello],
      image: `${base}/brand/tecnolambro-wordmark.png`,
      email: COMPANY.email,
      telephone: COMPANY.phone,
      vatID: COMPANY.vatFull,
      description,
      address: {
        "@type": "PostalAddress",
        streetAddress: op.street,
        postalCode: op.postalCode,
        addressLocality: op.city,
        addressRegion: op.province,
        addressCountry: op.country,
      },
      openingHoursSpecification: COMPANY.hours.map((h) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: h.days.map((d) => ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][d]),
        opens: h.opens,
        closes: h.closes,
      })),
      // TODO: "geo" quando il titolare conferma le coordinate della sede.
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      name: COMPANY.brandFull,
      url: base,
      inLanguage: indexedLocales().filter((l) => lingueDi(sito).includes(l)).map((l) => LOCALE_META[l].hreflang),
      publisher: { "@id": orgId },
    },
  ];
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url })),
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: stripTodo(item.a) },
    })),
  };
}

export type { AppPathname };

/** I segnaposto non vanno nei dati strutturati. */
export function stripTodo(text: string): string {
  return text.replace(/\s*\[(?:DA COMPLETARE|TO BE COMPLETED)[^\]]*\]\s*/g, " ").trim();
}
