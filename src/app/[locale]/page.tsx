import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { HeroA, HomePapa } from "@/components/home/HomePapa";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });
  return buildMetadata({ locale: locale as Locale, href: "/", title: t("title"), description: t("description") });
}

/**
 * Home (anteprima per papà, 03/12/2026) in 4 blocchi: hero A «leggera» (default), prodotti principali,
 * perché Tecnolambro, richiedi un preventivo.
 * La variante con l'hero B (intro + «Segui il segnale», invariata) si apre con ?hero=b:
 * src/proxy.ts la riscrive su /[locale]/hero-b, così questa pagina resta statica.
 */
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="hx" data-tone="dark" data-hero="a" data-gsap-dopo>
      <HeroA />
      <HomePapa />
    </div>
  );
}
