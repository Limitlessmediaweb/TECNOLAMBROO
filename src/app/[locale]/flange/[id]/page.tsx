import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { LOCALES } from "@/i18n/locales";
import { pageMetadata, breadcrumbsFor } from "@/lib/page";
import { absoluteUrl, buildMetadata, minuscolo, organizationId } from "@/lib/seo";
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
import { familyByKey, familySlug } from "@/data/families";
import { originDi } from "@/i18n/domini";
import { COMPANY } from "@/data/site";
import { fotoFlangia } from "@/lib/foto-prodotti";

/** Lunghezze massime di title e description per i risultati di Google (in cinese i caratteri occupano il doppio). */
const MAX_META = (locale: string) => (locale === "zh" ? { title: 46, description: 100 } : { title: 60, description: 155 });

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
  // prima canonical e description erano quelli dell'elenco /flange (tutte le schede uguali per Google).
  // Sigle e misure lunghe (CPR 2300 G, WR-2300) superano i limiti: in quel caso si usa la variante breve.
  const max = MAX_META(locale);
  const title = tf("metaTitle", valori);
  const description = tf("metaDescription", valori);
  const breve = tf("metaDescriptionBreve", valori);
  // norme MIL lunghe (MIL-DTL-3922/52E): anche la variante breve sfora, allora senza il tipo tra parentesi
  const minima = breve.replace(` (${valori.tipo})`, "").replace(`（${valori.tipo}）`, "");
  return buildMetadata({
    locale: locale as Locale,
    href: { pathname: "/flange/[id]", params: { id: f.id } },
    title: title.length > max.title ? tf("metaTitleBreve", valori) : title,
    description: description.length <= max.description ? description : breve.length <= max.description ? breve : minima,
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
  const href = { pathname: "/flange/[id]" as const, params: { id: f.id } };
  // pagina della famiglia di ogni prodotto su cui si monta la flangia (link interni scheda flangia → prodotti)
  const famigliaDi = (key: string) => {
    const fam = familyByKey(key);
    return fam ? { pathname: "/prodotti/[famiglia]" as const, params: { famiglia: familySlug(fam, locale) } } : null;
  };
  const foto = fotoFlangia(f.id);
  // dati strutturati della flangia: Product senza prezzi (si fa preventivo), solo dati già nella scheda
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: titolo,
    description: `${titolo} · ${f.perWR.join(", ")} · ${f.standard}`,
    url: absoluteUrl(href, locale as Locale),
    sku: f.id,
    ...(foto ? { image: new URL(foto.src, originDi(locale as Locale)).toString() } : {}),
    category: tf("title"),
    brand: { "@type": "Brand", name: COMPANY.brand },
    manufacturer: { "@id": organizationId(locale as Locale) },
    additionalProperty: [
      { "@type": "PropertyValue", name: t("norma"), value: f.standard },
      { "@type": "PropertyValue", name: "WR", value: f.perWR.join(", ") },
    ],
  };

  return (
    <>
      <JsonLd data={await breadcrumbsFor(locale as Locale, [{ name: tf("title"), href: "/flange" }, { name: sigla, href }])} />
      <JsonLd data={productJsonLd} />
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
                {prodotti.map((p) => {
                  const fam = famigliaDi(p.famiglia);
                  return (
                    <li key={p.id}>
                      {fam ? (
                        <Link href={fam} className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-3 text-sm transition-colors hover:border-accent hover:text-accent">
                          {nomeProdotto(p.id, p.nome)}
                        </Link>
                      ) : (
                        <span className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-3 text-sm">{nomeProdotto(p.id, p.nome)}</span>
                      )}
                    </li>
                  );
                })}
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
