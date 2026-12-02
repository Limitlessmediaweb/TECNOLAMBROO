import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { localizedHref } from "@/components/ui/TrackedLink";
import { SignalJourney, type JourneyText } from "@/components/journey/SignalJourney";
import { HomePapa } from "@/components/home/HomePapa";
import { Intro } from "@/components/domain/Intro";
import { CERTIFICATIONS } from "@/data/certifications";

export async function generateMetadata({ params }: PageProps<"/[locale]/hero-b">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });
  // variante di prova: mai indicizzata, la pagina vera è la home (canonical su "/")
  return { ...buildMetadata({ locale: locale as Locale, href: "/", title: t("title"), description: t("description") }), robots: { index: false, follow: false } };
}

const KEYS = [
  "aria", "scroll", "skip", "hudTitle", "signal",
  "c1", "c2", "c3", "c4", "c5", "c6", "c7",
  "heroEyebrow", "heroTitle", "heroText", "fact1k", "fact1v", "fact2k", "fact2v", "fact3k", "fact3v", "iso", "heroPhotoAlt",
  "enterTitle", "enterText", "enterLegend", "rigidTitle", "rigidText",
  "bendTitle", "bendText", "bendPhotoAlt", "bendPhotoCap", "twistTitle", "twistText",
  "flexTitle", "flexText", "videoSoon", "videoSoonCap", "videoSoonAlt",
  "chainTitle", "chainText", "chainPhotoAlt", "chainPhotoCap",
  "finalTitle", "finalText", "ctaConfig", "ctaQuote", "ctaNote", "skipIntro", "replayIntro",
] as const;

/**
 * Home con l'hero B: quella di prima, invariata (intro animata + «Segui il segnale» in 3D), poi gli stessi
 * blocchi della home A (prodotti principali, perché Tecnolambro, preventivo).
 * Si apre con /?hero=b (e /en?hero=b, ...): src/proxy.ts riscrive qui.
 */
export default async function HomeHeroB({ params }: PageProps<"/[locale]/hero-b">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("journey");
  const intro = await getTranslations("intro");
  const footer = await getTranslations("footer");
  const text = { ...Object.fromEntries(KEYS.map((k) => [k, t(k)])), logoAlt: footer("logoAlt") } as JourneyText;

  return (
    <>
      {/* Intro animata della prima visita (poi resta saltata); subito dopo, il percorso «Segui il segnale» */}
      <Intro tagline={intro("tagline")} skipLabel={intro("skip")} label={intro("label")} />
      <SignalJourney
        t={text}
        shopHref={await localizedHref("/configuratore")}
        quoteHref={await localizedHref({ pathname: "/contatti", hash: "preventivo" })}
        isoHref={await localizedHref({ pathname: "/azienda", hash: "qualita" })}
        iso={CERTIFICATIONS.map((c) => c.standard)}
      />
      <div className="hx" data-tone="dark" data-hero="b">
        <HomePapa />
      </div>
    </>
  );
}
