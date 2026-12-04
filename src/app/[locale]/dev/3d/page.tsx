import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Prova3D } from "@/3d/dev/Prova3D";

/**
 * /dev/3d: pagina di prova dei modelli 3D (parte B). Esiste SOLO in sviluppo e nelle anteprime:
 * in produzione (VERCEL_ENV=production) risponde 404. Non è in sitemap, è noindex e /dev/ è
 * escluso da robots.txt.
 */
export const metadata: Metadata = {
  title: "Prova 3D",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function Dev3DPage({ params }: PageProps<"/[locale]/dev/3d">) {
  // pagina interna con disegni e misure: SOLO sul PC in sviluppo, mai online (nemmeno nelle anteprime)
  if (process.env.NODE_ENV !== "development") notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  return <Prova3D />;
}
