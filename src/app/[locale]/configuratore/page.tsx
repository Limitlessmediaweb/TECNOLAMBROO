import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { Breadcrumbs } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { PageMessages } from "@/components/ui/PageMessages";
import { localizedHref } from "@/components/ui/TrackedLink";
import { PremiumConfigurator } from "@/components/configurator/premium/PremiumConfigurator";
import { DrawingUpload } from "@/components/configurator/premium/DrawingUpload";

export async function generateMetadata({ params }: PageProps<"/[locale]/configuratore">): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "configurator3d", "/configuratore");
}

/**
 * Configuratore 3D completo (ripristinato il 03/12/2026 dal ramo tecno-B-3d): tutti i prodotti con il modello
 * 3D che si aggiorna a ogni scelta, vista esplosa e quote. Le flange con disegno verificato hanno la loro
 * scheda in /flange/[id]. Nessun prezzo: alla fine il pezzo entra nella richiesta di preventivo.
 */
export default async function ConfiguratorPage({ params }: PageProps<"/[locale]/configuratore">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("premium.page");
  const requestPath = await localizedHref("/shop/richiesta");

  return (
    <PageMessages namespaces={["premium", "configurator", "cfg"]}>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: t("eyebrow"), href: "/configuratore" }])} />
      {/* #configura: ancora dei link «Configura» di schede, tabelle e preventivo */}
      <section id="configura" className="container-site scroll-mt-20 pb-16 pt-8 lg:pt-10">
        <Breadcrumbs items={[{ label: t("eyebrow") }]} />
        <header className="mb-8 mt-6 grid max-w-4xl gap-3">
          <h1 className="text-display-m font-extrabold uppercase wdth-wide">{t("title")}</h1>
          <p className="text-lead text-muted">{t("intro")}</p>
        </header>
        <PremiumConfigurator requestPath={requestPath} />
      </section>

      {/* Hai un disegno? Il pezzo fuori catalogo entra nella stessa richiesta */}
      <section id="disegno" className="scroll-mt-20 border-t border-line py-16 lg:py-24" aria-labelledby="drawing-title">
        <div className="container-site grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="grid content-start gap-4 lg:col-span-4">
            <h2 id="drawing-title" className="text-display-m font-bold">
              {t("drawingTitle")}
            </h2>
            <p className="text-muted">{t("drawingText")}</p>
            <p className="annot text-primary-ink">STEP · IGES · STL · PDF · DWG · DXF</p>
          </div>
          <div className="lg:col-span-8">
            <DrawingUpload requestPath={requestPath} />
          </div>
        </div>
      </section>
    </PageMessages>
  );
}
