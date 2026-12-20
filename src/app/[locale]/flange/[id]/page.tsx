import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { LOCALES } from "@/i18n/locales";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { buildMetadata, minuscolo } from "@/lib/seo";
import { Breadcrumbs, PageHeader } from "@/components/ui/Bits";
import { JsonLd } from "@/components/ui/JsonLd";
import { LocalLink as Link } from "@/components/ui/LocalLink";
import { localizedHref } from "@/components/ui/TrackedLink";
import { Viewer3D } from "@/3d/Viewer3D";
import { CATALOGO, configurazioneFlangia } from "@/3d/dati";
import { DISEGNI, disegnoDi } from "@/3d/disegni-interni";
import { RichiediPezzo } from "@/components/schede/RichiediPezzo";
import { FLANGE, flangiaUsabile } from "@/data/flange";
import { PRODOTTI_ATTIVI } from "@/lib/configurazione";

const perId = (id: string) => FLANGE.find((f) => f.id === id && flangiaUsabile(f));

/** Pagine pronte alla build: le 37 flange rifatte dai nostri disegni. Le altre si generano alla prima visita. */
export function generateStaticParams() {
  return LOCALES.flatMap((locale) => DISEGNI.filter((d) => perId(d.id)).map((d) => ({ locale, id: d.id })));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/flange/[id]">): Promise<Metadata> {
  const { locale, id } = await params;
  const f = perId(decodeURIComponent(id));
  if (!f) return pageMetadata(locale, "flanges", "/flange");
  const t = await getTranslations({ locale, namespace: "schede" });
  const tf = await getTranslations({ locale, namespace: "flangePage" });
  const valori = {
    sigla: disegnoDi(f.id)?.sigla ?? f.nome,
    wr: f.perWR.join(", "),
    norma: f.standard,
    tipo: minuscolo(t(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke"), locale),
  };
  // prima canonical e description erano quelli dell'elenco /flange (tutte le schede uguali per Google)
  return buildMetadata({
    locale: locale as Locale,
    href: { pathname: "/flange/[id]", params: { id: f.id } },
    title: tf("metaTitle", valori),
    description: tf("metaDescription", valori),
  });
}

/**
 * Scheda di una flangia: sigla, norma, misura della guida, tipo e prodotti su cui si monta, con un 3D
 * generico e «Richiedi preventivo». Decisione del titolare (05/12/2026): NESSUNA quota e nessun disegno
 * da scaricare; le misure precise le dà l'ufficio nel preventivo.
 */
export default async function FlangiaPage({ params }: PageProps<"/[locale]/flange/[id]">) {
  const { locale, id: grezzo } = await params;
  setRequestLocale(locale);
  const id = decodeURIComponent(grezzo);
  const f = perId(id);
  if (!f) notFound();
  const t = await getTranslations("schede");
  const tf = await getTranslations("flangePage");
  const d = disegnoDi(f.id);
  const sigla = d?.sigla ?? f.nome;
  const titolo = t("flangia", { sigla });
  const requestPath = await localizedHref("/shop/richiesta");

  const righe: [string, string][] = [
    [t("codice"), f.id],
    [t("norma"), f.standard],
    [t("perGuida"), f.perWR.join(", ")],
    [t("tipo"), t(f.stile === "piana" ? "tipoPiana" : f.stile === "gola" ? "tipoGola" : "tipoChoke")],
  ];
  const prodotti = PRODOTTI_ATTIVI.filter((p) => p.flangeCompatibili.includes(f.id));
  const tc = await getTranslations("cfg");
  const tcom = await getTranslations("common");
  const nomeProdotto = (pid: string, fb: string) => (tc.has(`prodotti.${pid}`) ? tc(`prodotti.${pid}`) : fb);
  const dettaglio = `${titolo} · ${f.perWR.join(", ")} · ${f.standard}`;

  return (
    <>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: tf("title"), href: "/flange" }, { name: sigla, href: { pathname: "/flange/[id]", params: { id: f.id } } }])} />
      <PageHeader
        crumbs={<Breadcrumbs items={[{ label: tf("title"), href: "/flange" }, { label: sigla }]} />}
        title={<h1 className="text-display-l font-extrabold uppercase wdth-wide">{titolo}</h1>}
        intro={<p>{f.perWR.join(", ")} · {f.standard}</p>}
      />
      <section className="container-site grid gap-10 pb-20 lg:grid-cols-12 lg:gap-8" data-scheda-flangia={f.id}>
        <div className="grid content-start gap-6 lg:col-span-6">
          <dl className="grid gap-px overflow-hidden border border-line bg-line text-sm">
            {righe.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3 bg-surface px-4 py-3">
                <dt className="text-muted">{k}</dt>
                <dd className="tabular">{v}</dd>
              </div>
            ))}
          </dl>
          {prodotti.length ? (
            <div>
              <h2 className="annot mb-3 uppercase tracking-[0.14em] text-muted">{t("montataSu")}</h2>
              <ul className="flex flex-wrap gap-2">
                {prodotti.map((p) => (
                  <li key={p.id} className="rounded-full border border-line-strong px-3 py-1 text-sm">
                    {nomeProdotto(p.id, p.nome)}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-sm text-muted">{tcom("quoteNota")}</p>
          <p className="text-sm text-muted">{tf("regola")}</p>
          <Link href="/flange" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline decoration-accent underline-offset-4">
            <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {t("tutte")}
          </Link>
        </div>

        <aside className="grid content-start gap-4 lg:sticky lg:top-24 lg:col-span-6" aria-label={t("anteprima")}>
          <Viewer3D config={configurazioneFlangia(CATALOGO, f)} />
          <p className="text-sm text-muted">{t("modelloNota")}</p>
          <RichiediPezzo code={f.id} detail={dettaglio} requestPath={requestPath} label={t("richiedi")} source="flangia" className="btn-lg self-start" />
        </aside>
      </section>
    </>
  );
}
