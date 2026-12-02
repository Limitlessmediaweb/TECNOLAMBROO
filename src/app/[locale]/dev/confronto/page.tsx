import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Confronto } from "@/3d/dev/Confronto";

/**
 * /dev/confronto: per ogni flangia rifatta dai nostri disegni, il disegno originale accanto al modello 3D
 * e la tabella «quota sul disegno / quota nel modello / fonte». SOLO sviluppo e anteprime: in produzione 404.
 */
export const metadata: Metadata = {
  title: "Confronto disegni / 3D",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

export default async function DevConfrontoPage({ params }: PageProps<"/[locale]/dev/confronto">) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  return <Confronto />;
}
