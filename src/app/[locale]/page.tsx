import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildMetadata } from "@/lib/seo";
import { HomeV5 } from "@/components/home/HomeV5";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.home" });
  return buildMetadata({ locale: locale as Locale, href: "/", title: t("title"), description: t("description") });
}

/**
 * Home (05/12/2026): hero leggera con un pezzo in 3D che ruota piano, numeri, prodotti, configuratore,
 * su misura, settori, perché Tecnolambro e preventivo (src/components/home/HomeV5.tsx).
 * Tolte l'intro animata e il percorso «Segui il segnale».
 */
export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeV5 />;
}
